import { createHash } from 'node:crypto';
import { AggregateRoot, BusinessRuleViolationError } from '@modules/shared/domain';
import {
  AiKnowledgeDocType,
  AiKnowledgeDocumentId,
  AiKnowledgeDocumentStatus,
  AiKnowledgeScope,
} from '../value-objects';

export function computeKnowledgeContentHash(content: string): string {
  return createHash('sha256').update(content.trim(), 'utf8').digest('hex');
}

export interface AiKnowledgeDocumentProps {
  id: AiKnowledgeDocumentId;
  orgId: string | null;
  scope: AiKnowledgeScope;
  docType: AiKnowledgeDocType;
  title: string;
  sourceUri: string;
  content: string;
  contentHash: string;
  version: number;
  status: AiKnowledgeDocumentStatus;
  chunkCount: number;
  errorMessage: string | null;
  createdBy: string;
  indexedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export class AiKnowledgeDocument extends AggregateRoot<AiKnowledgeDocumentId> {
  private readonly _orgId: string | null;
  private readonly _scope: AiKnowledgeScope;
  private readonly _docType: AiKnowledgeDocType;
  private _title: string;
  private _sourceUri: string;
  private _content: string;
  private _contentHash: string;
  private _version: number;
  private _status: AiKnowledgeDocumentStatus;
  private _chunkCount: number;
  private _errorMessage: string | null;
  private readonly _createdBy: string;
  private _indexedAt: Date | null;
  private readonly _createdAt: Date;
  private _updatedAt: Date;

  protected constructor(props: AiKnowledgeDocumentProps) {
    super(props.id);
    this._orgId = props.orgId;
    this._scope = props.scope;
    this._docType = props.docType;
    this._title = props.title;
    this._sourceUri = props.sourceUri;
    this._content = props.content;
    this._contentHash = props.contentHash;
    this._version = props.version;
    this._status = props.status;
    this._chunkCount = props.chunkCount;
    this._errorMessage = props.errorMessage;
    this._createdBy = props.createdBy;
    this._indexedAt = props.indexedAt ? new Date(props.indexedAt) : null;
    this._createdAt = new Date(props.createdAt);
    this._updatedAt = new Date(props.updatedAt);
  }

  public static create(props: {
    id?: AiKnowledgeDocumentId;
    orgId?: string | null;
    scope: AiKnowledgeScope;
    docType: AiKnowledgeDocType;
    title: string;
    sourceUri: string;
    content: string;
    createdBy: string;
  }): AiKnowledgeDocument {
    if (
      props.scope === AiKnowledgeScope.ORGANIZATION &&
      (!props.orgId || !props.orgId.trim())
    ) {
      throw new BusinessRuleViolationError(
        'Organization-scoped knowledge documents require an orgId.',
      );
    }
    if (props.scope === AiKnowledgeScope.GLOBAL && props.orgId) {
      throw new BusinessRuleViolationError(
        'Global knowledge documents cannot belong to a specific orgId.',
      );
    }
    const cleanTitle = props.title.trim();
    const cleanContent = props.content.trim();
    if (!cleanTitle || !cleanContent) {
      throw new BusinessRuleViolationError(
        'Knowledge document title and content must be non-empty.',
      );
    }

    const now = new Date();
    return new AiKnowledgeDocument({
      id: props.id ?? AiKnowledgeDocumentId.create(),
      orgId: props.orgId?.trim() || null,
      scope: props.scope,
      docType: props.docType,
      title: cleanTitle.slice(0, 255),
      sourceUri: props.sourceUri.trim().slice(0, 512),
      content: cleanContent,
      contentHash: computeKnowledgeContentHash(cleanContent),
      version: 1,
      status: AiKnowledgeDocumentStatus.PENDING,
      chunkCount: 0,
      errorMessage: null,
      createdBy: props.createdBy,
      indexedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  public static reconstitute(
    props: AiKnowledgeDocumentProps,
  ): AiKnowledgeDocument {
    return new AiKnowledgeDocument(props);
  }

  public isAccessibleToOrg(orgId: string): boolean {
    return (
      this._scope === AiKnowledgeScope.GLOBAL ||
      (this._scope === AiKnowledgeScope.ORGANIZATION && this._orgId === orgId)
    );
  }

  public markIndexed(chunkCount: number): void {
    this._status = AiKnowledgeDocumentStatus.INDEXED;
    this._chunkCount = Math.max(0, Math.floor(chunkCount));
    this._errorMessage = null;
    this._indexedAt = new Date();
    this._updatedAt = new Date();
  }

  public markFailed(errorMessage: string): void {
    this._status = AiKnowledgeDocumentStatus.FAILED;
    this._errorMessage = errorMessage.slice(0, 2000);
    this._updatedAt = new Date();
  }

  public markDeleted(): void {
    this._status = AiKnowledgeDocumentStatus.DELETED;
    this._updatedAt = new Date();
  }

  public updateContent(params: {
    title?: string;
    sourceUri?: string;
    content?: string;
  }): void {
    if (params.title?.trim()) {
      this._title = params.title.trim().slice(0, 255);
    }
    if (params.sourceUri?.trim()) {
      this._sourceUri = params.sourceUri.trim().slice(0, 512);
    }
    if (params.content?.trim()) {
      this._content = params.content.trim();
      this._contentHash = computeKnowledgeContentHash(this._content);
    }
    this._version += 1;
    this._status = AiKnowledgeDocumentStatus.PENDING;
    this._errorMessage = null;
    this._updatedAt = new Date();
  }

  public get orgId(): string | null {
    return this._orgId;
  }

  public get scope(): AiKnowledgeScope {
    return this._scope;
  }

  public get docType(): AiKnowledgeDocType {
    return this._docType;
  }

  public get title(): string {
    return this._title;
  }

  public get sourceUri(): string {
    return this._sourceUri;
  }

  public get content(): string {
    return this._content;
  }

  public get contentHash(): string {
    return this._contentHash;
  }

  public get version(): number {
    return this._version;
  }

  public get status(): AiKnowledgeDocumentStatus {
    return this._status;
  }

  public get chunkCount(): number {
    return this._chunkCount;
  }

  public get errorMessage(): string | null {
    return this._errorMessage;
  }

  public get createdBy(): string {
    return this._createdBy;
  }

  public get indexedAt(): Date | null {
    return this._indexedAt ? new Date(this._indexedAt) : null;
  }

  public get createdAt(): Date {
    return new Date(this._createdAt);
  }

  public get updatedAt(): Date {
    return new Date(this._updatedAt);
  }
}
