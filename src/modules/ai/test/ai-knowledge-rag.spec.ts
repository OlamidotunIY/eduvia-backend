import { ForbiddenException } from '@nestjs/common';
import { BusinessRuleViolationError } from '@modules/shared/domain';
import {
  AiKnowledgeDocType,
  AiKnowledgeDocument,
  AiKnowledgeDocumentNotFoundError,
  AiKnowledgeDocumentStatus,
  AiKnowledgeScope,
} from '../domain';
import { IngestKnowledgeDocumentCommand } from '../application/commands/ingest-knowledge-document/ingest-knowledge-document.command';
import { IngestKnowledgeDocumentHandler } from '../application/commands/ingest-knowledge-document/ingest-knowledge-document.handler';
import { DeleteKnowledgeDocumentCommand } from '../application/commands/delete-knowledge-document/delete-knowledge-document.command';
import { DeleteKnowledgeDocumentHandler } from '../application/commands/delete-knowledge-document/delete-knowledge-document.handler';

describe('Phase 7 Knowledge Document Lifecycle & Tenant Isolation', () => {
  it('enforces global vs organization document invariants and version hashing', () => {
    expect(() =>
      AiKnowledgeDocument.create({
        orgId: null,
        scope: AiKnowledgeScope.ORGANIZATION,
        docType: AiKnowledgeDocType.ORG_POLICY,
        title: 'Handbook',
        sourceUri: 'org://handbook',
        content: 'Rule 1',
        createdBy: 'admin-1',
      }),
    ).toThrow(BusinessRuleViolationError);

    expect(() =>
      AiKnowledgeDocument.create({
        orgId: 'org-1',
        scope: AiKnowledgeScope.GLOBAL,
        docType: AiKnowledgeDocType.PLATFORM_GUIDE,
        title: 'Guide',
        sourceUri: 'eduvia://guide',
        content: 'Global guide',
        createdBy: 'superadmin-1',
      }),
    ).toThrow(BusinessRuleViolationError);

    const doc = AiKnowledgeDocument.create({
      orgId: 'org-1',
      scope: AiKnowledgeScope.ORGANIZATION,
      docType: AiKnowledgeDocType.ORG_POLICY,
      title: 'Policy v1',
      sourceUri: 'org://policy',
      content: 'Attendance must be marked within 15 minutes.',
      createdBy: 'admin-1',
    });

    const firstHash = doc.contentHash;
    expect(firstHash).toHaveLength(64);
    expect(doc.isAccessibleToOrg('org-1')).toBe(true);
    expect(doc.isAccessibleToOrg('org-2')).toBe(false);

    doc.updateContent({ content: 'Updated policy text.' });
    expect(doc.version).toBe(2);
    expect(doc.contentHash).not.toBe(firstHash);
    expect(doc.status).toBe(AiKnowledgeDocumentStatus.PENDING);
  });

  it('ingests and updates knowledge documents cleanly through EduviaAiClientService', async () => {
    const store = new Map<string, AiKnowledgeDocument>();
    const repo = {
      findBySourceUri: jest.fn(async (orgId: string | null, uri: string) => {
        for (const item of store.values()) {
          if (item.orgId === orgId && item.sourceUri === uri) {
            return item;
          }
        }
        return null;
      }),
      save: jest.fn(async (entity: AiKnowledgeDocument) => {
        store.set(entity.id.unpack(), entity);
      }),
    };

    const aiClient = {
      ingestKnowledgeDocument: jest.fn().mockResolvedValue({
        documentId: 'doc-1',
        chunkCount: 3,
        status: 'indexed',
        indexName: 'eduvia_ai_knowledge_v1',
      }),
    };

    const handler = new IngestKnowledgeDocumentHandler(
      repo as any,
      aiClient as any,
    );

    const created = await handler.execute(
      new IngestKnowledgeDocumentCommand(
        'org-1',
        AiKnowledgeScope.ORGANIZATION,
        AiKnowledgeDocType.ORG_POLICY,
        'Late Work Policy',
        'org://late-work',
        'Assignments submitted late incur a 10% deduction per day.',
        'admin-1',
      ),
    );

    expect(created.status).toBe(AiKnowledgeDocumentStatus.INDEXED);
    expect(created.chunkCount).toBe(3);
    expect(created.version).toBe(1);

    const updated = await handler.execute(
      new IngestKnowledgeDocumentCommand(
        'org-1',
        AiKnowledgeScope.ORGANIZATION,
        AiKnowledgeDocType.ORG_POLICY,
        'Late Work Policy v2',
        'org://late-work',
        'Assignments submitted late incur a 5% deduction per day.',
        'admin-1',
      ),
    );
    expect(updated.version).toBe(2);
    expect(aiClient.ingestKnowledgeDocument).toHaveBeenCalledTimes(2);
  });

  it('blocks cross-org and unauthorized global document deletions', async () => {
    const orgDoc = AiKnowledgeDocument.create({
      orgId: 'org-1',
      scope: AiKnowledgeScope.ORGANIZATION,
      docType: AiKnowledgeDocType.ORG_POLICY,
      title: 'Org 1 Doc',
      sourceUri: 'org://1/doc',
      content: 'Org 1 secret rules.',
      createdBy: 'admin-1',
    });
    const globalDoc = AiKnowledgeDocument.create({
      orgId: null,
      scope: AiKnowledgeScope.GLOBAL,
      docType: AiKnowledgeDocType.BUSINESS_RULE,
      title: 'Platform Rule',
      sourceUri: 'eduvia://rule',
      content: 'Global rule.',
      createdBy: 'superadmin-1',
    });

    const repo = {
      findById: jest.fn(async (id: string) => {
        if (id === orgDoc.id.unpack()) return orgDoc;
        if (id === globalDoc.id.unpack()) return globalDoc;
        return null;
      }),
      save: jest.fn(),
    };
    const aiClient = {
      deleteKnowledgeDocument: jest.fn().mockResolvedValue(undefined),
    };

    const handler = new DeleteKnowledgeDocumentHandler(
      repo as any,
      aiClient as any,
    );

    await expect(
      handler.execute(
        new DeleteKnowledgeDocumentCommand('missing-doc', 'org-1', false),
      ),
    ).rejects.toThrow(AiKnowledgeDocumentNotFoundError);

    await expect(
      handler.execute(
        new DeleteKnowledgeDocumentCommand(
          orgDoc.id.unpack(),
          'org-2',
          false,
        ),
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      handler.execute(
        new DeleteKnowledgeDocumentCommand(
          globalDoc.id.unpack(),
          'org-1',
          false,
        ),
      ),
    ).rejects.toThrow(ForbiddenException);

    const res = await handler.execute(
      new DeleteKnowledgeDocumentCommand(orgDoc.id.unpack(), 'org-1', false),
    );
    expect(res).toEqual({ deleted: true });
    expect(orgDoc.status).toBe(AiKnowledgeDocumentStatus.DELETED);
    expect(aiClient.deleteKnowledgeDocument).toHaveBeenCalledWith(
      expect.objectContaining({ documentId: orgDoc.id.unpack(), orgId: 'org-1' }),
    );
  });
});
