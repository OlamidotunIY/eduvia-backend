import { Query } from '@nestjs/cqrs';
import { MyTeacherApplicationDTO } from './get-my-teacher-applications.dto';

export class GetMyTeacherApplicationsQuery extends Query<
  MyTeacherApplicationDTO[]
> {
  constructor(public readonly applicantUserId: string) {
    super();
  }
}
