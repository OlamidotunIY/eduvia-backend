import { BaseRepository } from '@modules/shared/domain';
import {
  AiDelegationCategory,
  AiDelegationPolicyId,
} from '../value-objects';
import { AiTeacherDelegationPolicy } from '../model/AiTeacherDelegationPolicy';

export abstract class IAiTeacherDelegationPolicyRepository extends BaseRepository<
  AiTeacherDelegationPolicy,
  AiDelegationPolicyId
> {
  public abstract findByOrgTeacherCategory(
    orgId: string,
    teacherId: string,
    category: AiDelegationCategory,
  ): Promise<AiTeacherDelegationPolicy | null>;

  public abstract findAllByTeacherAndOrg(
    orgId: string,
    teacherId: string,
  ): Promise<AiTeacherDelegationPolicy[]>;
}
