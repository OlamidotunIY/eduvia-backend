import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  NotFoundException,
  Param,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import {
  AuthGuard,
  CurrentUser,
  FirebaseStorageService,
  type CurrentUserPayload,
  type StoragePath,
} from '@modules/shared';
import {
  CreateUploadUrlDto,
  MAX_UNIVERSAL_UPLOAD_BYTES,
} from '../dto/upload.dto';

interface UploadedExpressFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

const ALLOWED_FOLDERS = new Set<StoragePath>([
  'chat-attachments',
  'documents',
  'media',
  'student-responses',
  'org-logos',
  'board-images',
  'question-images',
  'avatars',
]);

const LOCAL_UPLOADS_DIR = process.env.LOCAL_UPLOADS_DIR
  ? path.resolve(process.env.LOCAL_UPLOADS_DIR)
  : path.join(os.tmpdir(), 'eduvia-uploads');
const SAFE_STORED_NAME_RE = /^[a-zA-Z0-9._-]+$/;

function resolveFolder(raw?: string): StoragePath {
  if (raw && ALLOWED_FOLDERS.has(raw as StoragePath)) {
    return raw as StoragePath;
  }
  return 'media';
}

function extractExtension(filename: string): string {
  const parts = filename.split('.');
  if (parts.length < 2) return 'bin';
  const ext = parts.pop()?.toLowerCase().replace(/[^a-z0-9]/g, '');
  return ext || 'bin';
}

@Controller('uploads')
export class StorageController {
  constructor(private readonly firebaseStorage: FirebaseStorageService) {}

  @Post('url')
  @UseGuards(AuthGuard)
  async createUploadUrl(
    @Body() dto: CreateUploadUrlDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    if (dto.sizeBytes && dto.sizeBytes > MAX_UNIVERSAL_UPLOAD_BYTES) {
      throw new BadRequestException(
        `File size exceeds maximum allowed limit of ${Math.round(MAX_UNIVERSAL_UPLOAD_BYTES / (1024 * 1024))} MB`,
      );
    }

    const userId = user.userId ?? (user as unknown as { sub?: string }).sub ?? 'anonymous';
    const folder = resolveFolder(dto.folder);
    const ext = extractExtension(dto.filename);
    const result = await this.firebaseStorage.generateUploadUrl({
      folder,
      orgId: dto.orgId || 'general',
      userId,
      fileExtension: ext,
      contentType: dto.contentType || 'application/octet-stream',
      maxSizeBytes: MAX_UNIVERSAL_UPLOAD_BYTES,
      expiresInSeconds: 900,
    });

    return {
      uploadUrl: result.uploadUrl,
      fileUrl: result.downloadUrl,
      fileKey: result.fileKey,
      expiresAt: result.expiresAt,
      isConfigured: result.isConfigured,
      maxSizeBytes: MAX_UNIVERSAL_UPLOAD_BYTES,
    };
  }

  @Post()
  @UseGuards(AuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_UNIVERSAL_UPLOAD_BYTES },
    }),
  )
  async uploadFile(
    @UploadedFile() file: UploadedExpressFile | undefined,
    @CurrentUser() user: CurrentUserPayload,
    @Body('folder') rawFolder?: string,
    @Body('orgId') orgId?: string,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('No file provided');
    }
    if (file.size > MAX_UNIVERSAL_UPLOAD_BYTES) {
      throw new BadRequestException(
        `File exceeds maximum size of ${Math.round(MAX_UNIVERSAL_UPLOAD_BYTES / (1024 * 1024))} MB`,
      );
    }

    const userId = user.userId ?? (user as unknown as { sub?: string }).sub ?? 'anonymous';
    const folder = resolveFolder(rawFolder);
    const ext = extractExtension(file.originalname);
    const contentType = file.mimetype || 'application/octet-stream';

    const urlSpec = await this.firebaseStorage.generateUploadUrl({
      folder,
      orgId: orgId || 'general',
      userId,
      fileExtension: ext,
      contentType,
      maxSizeBytes: MAX_UNIVERSAL_UPLOAD_BYTES,
      expiresInSeconds: 900,
    });

    if (urlSpec.isConfigured) {
      const putRes = await fetch(urlSpec.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: file.buffer as unknown as BodyInit,
      });
      if (!putRes.ok) {
        throw new BadRequestException(
          `Cloud storage upload failed (HTTP ${putRes.status})`,
        );
      }
      return {
        url: urlSpec.downloadUrl,
        fileKey: urlSpec.fileKey,
        name: file.originalname,
        mimeType: contentType,
        sizeBytes: file.size,
        maxSizeBytes: MAX_UNIVERSAL_UPLOAD_BYTES,
      };
    }

    // Local development fallback storage so browser previews work even without Firebase credentials
    await fs.promises.mkdir(LOCAL_UPLOADS_DIR, { recursive: true });
    const storedName = `${uuidv4()}.${ext}`;
    const filePath = path.join(LOCAL_UPLOADS_DIR, storedName);
    const metaPath = `${filePath}.meta.json`;
    await fs.promises.writeFile(filePath, file.buffer);
    await fs.promises.writeFile(
      metaPath,
      JSON.stringify({ contentType, originalName: file.originalname }),
      'utf-8',
    );

    return {
      url: `/uploads/files/${storedName}`,
      fileKey: `${folder}/${storedName}`,
      name: file.originalname,
      mimeType: contentType,
      sizeBytes: file.size,
      maxSizeBytes: MAX_UNIVERSAL_UPLOAD_BYTES,
    };
  }

  @Get('files/:storedName')
  @Header('Cross-Origin-Resource-Policy', 'cross-origin')
  async serveLocalFile(
    @Param('storedName') storedName: string,
    @Res() res: Response,
  ) {
    if (!SAFE_STORED_NAME_RE.test(storedName)) {
      throw new NotFoundException('File not found');
    }

    const filePath = path.join(LOCAL_UPLOADS_DIR, path.basename(storedName));
    if (!fs.existsSync(filePath)) {
      throw new NotFoundException('File not found');
    }

    let contentType = 'application/octet-stream';
    const metaPath = `${filePath}.meta.json`;
    if (fs.existsSync(metaPath)) {
      try {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as {
          contentType?: string;
        };
        if (meta.contentType) contentType = meta.contentType;
      } catch {
        // ignore invalid metadata sidecar
      }
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(filePath);
  }
}
