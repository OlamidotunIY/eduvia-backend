import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import {
  App,
  applicationDefault,
  cert,
  getApps,
  initializeApp,
  ServiceAccount,
} from 'firebase-admin/app';
import { getMessaging, Messaging } from 'firebase-admin/messaging';
import {
  IPushNotificationPort,
  PushNotificationPayload,
  PushNotificationResult,
} from '../../domain';

const INVALID_TOKEN_CODES = new Set([
  'messaging/invalid-registration-token',
  'messaging/registration-token-not-registered',
]);

@Injectable()
export class FcmPushAdapter implements IPushNotificationPort, OnModuleInit {
  private readonly logger = new Logger(FcmPushAdapter.name);
  private messaging: Messaging | null = null;
  private initAttempted = false;

  onModuleInit(): void {
    this.ensureInitialized();
  }

  private ensureInitialized(): Messaging | null {
    if (this.messaging) return this.messaging;
    if (this.initAttempted) return null;
    this.initAttempted = true;

    try {
      const existingApps = getApps();
      let app: App | null = existingApps.length > 0 ? existingApps[0] : null;

      if (!app) {
        const inlineJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
        const credPath = (
          process.env.FIREBASE_SERVICE_ACCOUNT_PATH ??
          process.env.GOOGLE_SERVICE_ACCOUNT_PATH ??
          process.env.GOOGLE_APPLICATION_CREDENTIALS
        )?.trim();

        if (inlineJson) {
          const parsed = JSON.parse(inlineJson) as ServiceAccount;
          app = initializeApp({
            credential: cert(parsed),
            projectId:
              (parsed as { project_id?: string }).project_id ??
              parsed.projectId,
          });
        } else {
          const resolvedCredPath = this.resolveServiceAccountPath(credPath);
          if (resolvedCredPath) {
            const parsed = JSON.parse(
              fs.readFileSync(resolvedCredPath, 'utf-8'),
            ) as ServiceAccount;
            app = initializeApp({
              credential: cert(parsed),
              projectId:
                (parsed as { project_id?: string }).project_id ??
                parsed.projectId,
            });
            this.logger.log(
              `[FCM] Loaded service account from ${resolvedCredPath}`,
            );
          } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
            app = initializeApp({ credential: applicationDefault() });
          }
        }
      }

      if (!app) {
        this.logger.warn(
          '[FCM] Firebase Admin credentials not configured (set GOOGLE_SERVICE_ACCOUNT_JSON or FIREBASE_SERVICE_ACCOUNT_PATH). Push delivery is disabled until credentials are provided.',
        );
        return null;
      }

      this.messaging = getMessaging(app);
      this.logger.log('[FCM] Firebase Admin SDK initialized for push delivery.');
      return this.messaging;
    } catch (error) {
      this.logger.error(
        `[FCM] Failed to initialize Firebase Admin SDK: ${(error as Error).message}`,
        (error as Error).stack,
      );
      return null;
    }
  }

  private resolveServiceAccountPath(explicitPath?: string): string | null {
    if (explicitPath && fs.existsSync(explicitPath)) {
      return explicitPath;
    }
    const candidateDirs = [
      path.resolve(process.cwd(), 'infrastructure', 'Firebase'),
      path.resolve(process.cwd(), 'infrastructure', 'firebase'),
    ];
    for (const dir of candidateDirs) {
      if (!fs.existsSync(dir)) continue;
      const jsonFile = fs
        .readdirSync(dir)
        .find((name) => name.endsWith('.json'));
      if (jsonFile) {
        return path.join(dir, jsonFile);
      }
    }
    return null;
  }

  async sendPushNotification(
    tokens: string[],
    payload: PushNotificationPayload,
  ): Promise<PushNotificationResult> {
    const cleanTokens = Array.from(
      new Set((tokens ?? []).map((t) => t?.trim()).filter(Boolean)),
    );
    if (cleanTokens.length === 0) {
      return { successCount: 0, failureCount: 0, invalidTokens: [] };
    }

    const messaging = this.ensureInitialized();
    if (!messaging) {
      this.logger.warn(
        `[FCM] Skipping push "${payload.title}" to ${cleanTokens.length} token(s): Firebase Admin credentials missing.`,
      );
      return {
        successCount: 0,
        failureCount: cleanTokens.length,
        invalidTokens: [],
      };
    }

    // FCM data payload values must all be strings.
    const dataPayload: Record<string, string> = {};
    if (payload.data && typeof payload.data === 'object') {
      for (const [key, value] of Object.entries(payload.data)) {
        if (value === undefined || value === null) continue;
        dataPayload[key] =
          typeof value === 'string' ? value : JSON.stringify(value);
      }
    }

    const response = await messaging.sendEachForMulticast({
      tokens: cleanTokens,
      notification: {
        title: payload.title,
        body: payload.body,
      },
      data: dataPayload,
      android: {
        priority: 'high',
        notification: {
          channelId: 'eduvia_high_importance',
          sound: 'default',
        },
      },
      apns: {
        headers: {
          'apns-priority': '10',
        },
        payload: {
          aps: {
            alert: {
              title: payload.title,
              body: payload.body,
            },
            sound: 'default',
            badge: 1,
          },
        },
      },
    });

    const invalidTokens: string[] = [];
    response.responses.forEach((res, idx) => {
      if (!res.success) {
        const code = res.error?.code;
        if (code && INVALID_TOKEN_CODES.has(code)) {
          invalidTokens.push(cleanTokens[idx]);
        } else {
          this.logger.warn(
            `[FCM] Push failed for token index ${idx} (${code ?? 'unknown'}): ${res.error?.message ?? 'unknown error'}`,
          );
        }
      }
    });

    this.logger.log(
      `[FCM] Delivered "${payload.title}": ${response.successCount} succeeded, ${response.failureCount} failed, ${invalidTokens.length} invalid token(s) flagged for cleanup.`,
    );

    return {
      successCount: response.successCount,
      failureCount: response.failureCount,
      invalidTokens,
    };
  }
}
