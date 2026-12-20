import { Injectable, Optional } from '@nestjs/common';
import {
  IAssessmentQueryPort,
  PrismaService,
  SharedAssessmentDto,
  SharedMasteryDto,
  SharedQuestionDetailDto,
  SharedQuestionDto,
} from '@modules/shared';
import {
  IAssessmentRepository,
  IMasteryRecordRepository,
  IQuestionRepository,
} from '../../domain';

@Injectable()
export class AssessmentQueryAdapter implements IAssessmentQueryPort {
  constructor(
    private readonly questionRepository: IQuestionRepository,
    private readonly assessmentRepository: IAssessmentRepository,
    private readonly masteryRecordRepository: IMasteryRecordRepository,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  public async getQuestionsByIds(
    ids: string[],
  ): Promise<SharedQuestionDetailDto[]> {
    const uniqueIds = Array.from(new Set(ids)).filter(Boolean);
    if (uniqueIds.length === 0) return [];

    if (this.prisma) {
      const records = await this.prisma.question.findMany({
        where: { id: { in: uniqueIds } },
        include: { options: true },
      });
      return records.map((q) => ({
        id: q.id,
        type: q.type,
        stem: q.stem,
        subject: q.subject,
        difficultyLevel: q.difficultyLevel,
        maxMarks: q.maxMarks,
        boardPayload:
          q.boardPayload && typeof q.boardPayload === 'object'
            ? (q.boardPayload as Record<string, unknown>)
            : null,
        options: q.options.map((opt) => ({
          id: opt.id,
          key: opt.key,
          text: opt.text,
          imageUrl: opt.imageUrl ?? null,
        })),
      }));
    }

    const found = await Promise.all(
      uniqueIds.map((id) => this.questionRepository.findById(id)),
    );
    return found
      .filter((q): q is NonNullable<typeof q> => Boolean(q))
      .map((q) => ({
        id: q.id.unpack(),
        type: q.type,
        stem: q.stem,
        subject: q.subject,
        difficultyLevel: q.difficultyLevel,
        maxMarks: q.maxMarks,
        boardPayload: q.boardPayload ?? null,
        options: q.options.map((opt) => ({
          id: opt.id.unpack(),
          key: opt.key,
          text: opt.text,
          imageUrl: opt.imageUrl ?? null,
        })),
      }));
  }

  public async getQuestionById(id: string): Promise<SharedQuestionDto | null> {
    const question = await this.questionRepository.findById(id);
    if (!question) return null;
    return {
      id: question.id.unpack(),
      stem: question.stem,
      type: question.type,
      maxMarks: question.maxMarks,
      difficultyLevel: question.difficultyLevel,
      subject: question.subject,
      curriculumNodeId: question.curriculumNodeId,
      isPublished: question.isPublished,
    };
  }

  public async getAssessmentById(id: string): Promise<SharedAssessmentDto | null> {
    const assessment = await this.assessmentRepository.findById(id);
    if (!assessment) return null;
    return {
      id: assessment.id.unpack(),
      lessonId: assessment.lessonId,
      studentId: assessment.studentId,
      orgId: assessment.orgId,
      status: assessment.status,
      totalMaxMarks: assessment.totalMaxMarks,
      totalMarksAwarded: assessment.totalMarksAwarded,
      scorePercent: assessment.scorePercent,
    };
  }

  public async getAssessmentByLessonAndStudent(
    lessonId: string,
    studentId: string,
  ): Promise<SharedAssessmentDto | null> {
    const assessment = await this.assessmentRepository.findByLessonAndStudent(
      lessonId,
      studentId,
    );
    if (!assessment) return null;
    return {
      id: assessment.id.unpack(),
      lessonId: assessment.lessonId,
      studentId: assessment.studentId,
      orgId: assessment.orgId,
      status: assessment.status,
      totalMaxMarks: assessment.totalMaxMarks,
      totalMarksAwarded: assessment.totalMarksAwarded,
      scorePercent: assessment.scorePercent,
    };
  }

  public async getStudentMastery(
    studentId: string,
    curriculumNodeId: string,
    orgId: string,
  ): Promise<SharedMasteryDto | null> {
    const record = await this.masteryRecordRepository.findByStudentAndNode(
      studentId,
      curriculumNodeId,
      orgId,
    );
    if (!record) return null;
    return {
      id: record.id.unpack(),
      studentId: record.studentId,
      curriculumNodeId: record.curriculumNodeId,
      orgId: record.orgId,
      masteryLevel: record.masteryLevel,
      teacherAssessedScore: record.teacherAssessedScore,
      systemCalculatedScore: record.systemCalculatedScore,
      assessmentCount: record.assessmentCount,
      lastUpdatedAt: record.lastUpdatedAt,
    };
  }

  public async getStudentMasteryList(
    studentId: string,
    orgId?: string,
  ): Promise<SharedMasteryDto[]> {
    const records = await this.masteryRecordRepository.findByStudentId(
      studentId,
      orgId,
    );
    return records.map((record) => ({
      id: record.id.unpack(),
      studentId: record.studentId,
      curriculumNodeId: record.curriculumNodeId,
      orgId: record.orgId,
      masteryLevel: record.masteryLevel,
      teacherAssessedScore: record.teacherAssessedScore,
      systemCalculatedScore: record.systemCalculatedScore,
      assessmentCount: record.assessmentCount,
      lastUpdatedAt: record.lastUpdatedAt,
    }));
  }
}
