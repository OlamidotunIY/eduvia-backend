import { Injectable } from '@nestjs/common';
import { Job } from 'bullmq';
import {
  IMasteryRecordRepository,
  MasteryRecord,
} from '../../../domain';

@Injectable()
export class AssessmentFinalizedProcessor {
  constructor(
    private readonly masteryRecordRepository: IMasteryRecordRepository,
  ) {}

  async process(job: Job<any, any, string>): Promise<void> {
    if (job.name === 'AssessmentFinalizedEvent') {
      const payload = job.data.payload;
      const { studentId, scorePercent, curriculumNodeId, orgId } = payload;

      if (!curriculumNodeId || !orgId) return;

      let record = await this.masteryRecordRepository.findByStudentAndNode(
        studentId,
        curriculumNodeId,
        orgId,
      );

      if (!record) {
        record = MasteryRecord.create(
          {
            studentId,
            curriculumNodeId,
            orgId,
          },
          job.data.correlationId,
        );
      }

      record.updateFromAssessment(
        scorePercent,
        payload.lessonId,
        job.data.correlationId,
      );
      await this.masteryRecordRepository.save(record);
    }
  }
}
