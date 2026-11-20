import { AggregateRoot } from '@modules/shared/domain';
import { AiTeacherPreferenceId } from '../value-objects';

export interface AiTeacherPreferenceProps {
  id: AiTeacherPreferenceId;
  orgId: string;
  teacherId: string;
  tone: string;
  defaultModel: string | null;
  voiceEnabled: boolean;
  customNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class AiTeacherPreference extends AggregateRoot<AiTeacherPreferenceId> {
  private readonly _orgId: string;
  private readonly _teacherId: string;
  private _tone: string;
  private _defaultModel: string | null;
  private _voiceEnabled: boolean;
  private _customNotes: string | null;
  private readonly _createdAt: Date;
  private _updatedAt: Date;

  protected constructor(props: AiTeacherPreferenceProps) {
    super(props.id);
    this._orgId = props.orgId;
    this._teacherId = props.teacherId;
    this._tone = props.tone;
    this._defaultModel = props.defaultModel;
    this._voiceEnabled = props.voiceEnabled;
    this._customNotes = props.customNotes;
    this._createdAt = new Date(props.createdAt);
    this._updatedAt = new Date(props.updatedAt);
  }

  public static create(props: {
    id?: AiTeacherPreferenceId;
    orgId: string;
    teacherId: string;
    tone?: string;
    defaultModel?: string | null;
    voiceEnabled?: boolean;
    customNotes?: string | null;
  }): AiTeacherPreference {
    const now = new Date();
    return new AiTeacherPreference({
      id: props.id ?? AiTeacherPreferenceId.create(),
      orgId: props.orgId,
      teacherId: props.teacherId,
      tone: props.tone?.trim() || 'warm',
      defaultModel: props.defaultModel?.trim() || null,
      voiceEnabled: props.voiceEnabled ?? false,
      customNotes: props.customNotes?.trim() || null,
      createdAt: now,
      updatedAt: now,
    });
  }

  public static reconstitute(
    props: AiTeacherPreferenceProps,
  ): AiTeacherPreference {
    return new AiTeacherPreference(props);
  }

  public update(props: {
    tone?: string;
    defaultModel?: string | null;
    voiceEnabled?: boolean;
    customNotes?: string | null;
  }): void {
    if (props.tone !== undefined) {
      this._tone = props.tone.trim() || 'warm';
    }
    if (props.defaultModel !== undefined) {
      this._defaultModel = props.defaultModel ? props.defaultModel.trim() : null;
    }
    if (props.voiceEnabled !== undefined) {
      this._voiceEnabled = props.voiceEnabled;
    }
    if (props.customNotes !== undefined) {
      this._customNotes = props.customNotes ? props.customNotes.trim() : null;
    }
    this._updatedAt = new Date();
  }

  public get orgId(): string {
    return this._orgId;
  }

  public get teacherId(): string {
    return this._teacherId;
  }

  public get tone(): string {
    return this._tone;
  }

  public get defaultModel(): string | null {
    return this._defaultModel;
  }

  public get voiceEnabled(): boolean {
    return this._voiceEnabled;
  }

  public get customNotes(): string | null {
    return this._customNotes;
  }

  public get createdAt(): Date {
    return new Date(this._createdAt);
  }

  public get updatedAt(): Date {
    return new Date(this._updatedAt);
  }
}
