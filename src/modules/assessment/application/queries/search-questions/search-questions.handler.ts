import { Optional } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { ICurriculumQueryPort } from '@modules/shared';
import { SearchQuestionsQuery } from './search-questions.query';
import { SearchQuestionsResultDto } from './search-questions.dto';
import { IQuestionRepository } from '../../../domain';

@QueryHandler(SearchQuestionsQuery)
export class SearchQuestionsHandler
  implements IQueryHandler<SearchQuestionsQuery, SearchQuestionsResultDto>
{
  constructor(
    private readonly questionRepository: IQuestionRepository,
    @Optional()
    private readonly curriculumQuery?: ICurriculumQueryPort,
  ) {}

  async execute(query: SearchQuestionsQuery): Promise<SearchQuestionsResultDto> {
    const roleUpper = query.userRole?.toUpperCase();
    const isLearner = roleUpper === 'STUDENT' || roleUpper === 'LEARNER';
    const expandedNodeIds = await this.expandCurriculumNodeIds(
      query.filter.curriculumNodeIds,
    );
    const effectiveFilter = {
      ...query.filter,
      ...(expandedNodeIds ? { curriculumNodeIds: expandedNodeIds } : {}),
      ...(isLearner ? { isPublished: true } : {}),
    };

    const [questions, total] = query.orgId
      ? await Promise.all([
          this.questionRepository.findForOrg(
            query.orgId,
            query.teacherId,
            effectiveFilter,
            query.pagination,
          ),
          this.questionRepository.countForOrg(
            query.orgId,
            query.teacherId,
            effectiveFilter,
          ),
        ])
      : [
          await this.questionRepository.search(effectiveFilter, query.pagination),
          questionsCount(await this.questionRepository.search(effectiveFilter)),
        ];

    return {
      items: questions.map((question) => ({
        id: question.id.unpack(),
        ownerType: question.ownerType,
        ownerId: question.ownerId,
        orgId: question.orgId,
        type: question.type,
        stem: question.stem,
        options: question.options.map((opt) => ({
          key: opt.key,
          text: opt.text,
          imageUrl: opt.imageUrl,
        })),
        correctOptionKey: isLearner ? null : question.correctOptionKey,
        markScheme: isLearner ? null : question.markScheme,
        boardPayload: isLearner
          ? question.boardPayload?.diagram
            ? { diagram: question.boardPayload.diagram }
            : null
          : question.boardPayload,
        maxMarks: question.maxMarks,
        difficultyLevel: question.difficultyLevel,
        subject: question.subject,
        curriculumNodeId: question.curriculumNodeId,
        examBoard: question.examBoard,
        yearGroup: question.yearGroup,
        tags: question.tags,
        provenance: question.provenance.toJSON(),
        isPublished: question.isPublished,
        usageCount: question.usageCount,
        avgScore: question.avgScore,
        correctRate: question.correctRate,
        createdAt: question.createdAt,
        updatedAt: question.updatedAt,
      })),
      total,
    };
  }

  private async expandCurriculumNodeIds(
    rawIds?: string[],
  ): Promise<string[] | undefined> {
    if (!rawIds || rawIds.length === 0) return undefined;
    const cleaned = rawIds.map((id) => id.trim()).filter(Boolean);
    if (cleaned.length === 0) return undefined;
    if (!this.curriculumQuery) return cleaned;

    const expanded = new Set<string>();
    for (const nodeId of cleaned) {
      const node = await this.curriculumQuery.getCurriculumNodeById(nodeId);
      if (!node) {
        expanded.add(nodeId);
        continue;
      }
      const descendants = await this.curriculumQuery.getCurriculumNodesByPath(
        node.path,
      );
      addDescendantIds(expanded, nodeId, descendants);
    }
    return Array.from(expanded);
  }
}

function questionsCount(items: unknown[]): number {
  return items.length;
}

function addDescendantIds(
  target: Set<string>,
  rootId: string,
  nodes: Array<{ id: string }>,
): void {
  target.add(rootId);
  for (const n of nodes) {
    target.add(n.id);
  }
}
