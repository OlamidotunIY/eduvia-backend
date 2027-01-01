import { Injectable } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { PrismaService } from '@modules/shared';
import { GetParentStudentsQuery, GetUserByIdQuery } from '../../application';
import { UpdateUserCommand } from '../../application/commands/update-user';
import { CompleteUserOnboardingDto, RegisterStudentDto, UpdateTeacherProfileDto, UpdateUserDto } from '../dto';
import { TeacherPortfolioService } from './teacher-portfolio.service';
import { UserId } from '../../domain';
import { RegisterStudentCommand } from '../../application/commands/register-student';
import { CompleteUserOnboardingCommand } from '../../application/commands/complete-user-onboarding';

@Injectable()
export class UserService {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly prisma: PrismaService,
    private readonly teacherPortfolioService: TeacherPortfolioService,
  ) {}

  async getMe(userId: string) {
    return this.queryBus.execute(new GetUserByIdQuery({ userId }));
  }

  async getMyTeacherProfile(userId: string) {
    return this.teacherPortfolioService.getMyTeacherProfile(userId);
  }

  async updateMyTeacherProfile(userId: string, dto: UpdateTeacherProfileDto) {
    return this.teacherPortfolioService.updateMyTeacherProfile(userId, dto);
  }

  async getParentStudents(parentUserId: string) {
    return this.queryBus.execute(new GetParentStudentsQuery(parentUserId));
  }

  async updateProfile(
    userId: string,
    dto: UpdateUserDto,
    correlationId: string,
  ) {
    return this.commandBus.execute(
      new UpdateUserCommand({
        userId,
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email,
        correlationId,
      }),
    );
  }

  async completeOnboarding(userId: string, dto: CompleteUserOnboardingDto, correlationId: string) {
    return this.commandBus.execute(new CompleteUserOnboardingCommand({
      userId, userType: dto.userType, firstName: dto.firstName, lastName: dto.lastName,
      timezone: dto.timezone, correlationId,
    }));
  }

  async registerStudent(parentUserId: string, dto: RegisterStudentDto) {
    return this.commandBus.execute(
      new RegisterStudentCommand({
        parentUserId: UserId.from(parentUserId),
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email,
        username: dto.username,
        passwordRaw: dto.password,
        dateOfBirth: new Date(dto.dateOfBirth),
        countryCode: dto.countryCode,
        timezone: dto.timezone,
        gradeLevel: dto.gradeLevel,
      }),
    );
  }

  async getSettings(userId: string, deviceToken?: string) {
    const [user, settings, activePushDeviceCount, currentDeviceTokenCount] =
      await Promise.all([
        this.prisma.user.findUnique({ where: { id: userId } }),
        this.prisma.userSettings.findUnique({ where: { userId } }),
        this.prisma.deviceToken.count({ where: { userId, isActive: true } }),
        deviceToken
          ? this.prisma.deviceToken.count({
              where: { userId, token: deviceToken, isActive: true },
            })
          : Promise.resolve(0),
      ]);
    const hasActivePushDevice = activePushDeviceCount > 0;
    const currentDeviceRegistered = deviceToken
      ? currentDeviceTokenCount > 0
      : false;
    const storedNotifs = settings?.notifications as
      | Record<string, unknown>
      | undefined;

    return {
      userId,
      timezone: user?.timezone ?? 'UTC',
      twoFactorEnabled: Boolean(user?.twoFactorEnabled),
      hasActivePushDevice,
      currentDeviceRegistered,
      activePushDeviceCount,
      phoneNumber: settings?.phoneNumber ?? null,
      locale: settings?.locale ?? 'en-US',
      appearance: (settings?.appearance as Record<string, unknown>) ?? {
        theme: 'system',
        compactMode: false,
        reducedMotion: false,
        highContrast: false,
      },
      notifications: {
        email: true,
        push: true,
        sms: false,
        lessonReminders: true,
        messageAlerts: true,
        weeklyDigest: true,
        billingNotices: true,
        marketingNews: false,
        ...(storedNotifs ?? {}),
        push:
          storedNotifs && storedNotifs.push !== undefined
            ? Boolean(storedNotifs.push)
            : true,
      },
      learningBoard: (settings?.learningBoard as Record<string, unknown>) ?? {
        defaultSurface: 'whiteboard',
        showGrid: true,
        penWidth: 2,
        smartInk: true,
      },
      audioVideo: (settings?.audioVideo as Record<string, unknown>) ?? {
        noiseSuppression: true,
        echoCancellation: true,
        autoJoinAudio: true,
      },
      teaching: {
        defaultDurationMins: 60,
        bufferMins: 10,
        autoRecord: false,
        aiNoteDrafting: true,
        availabilityDays: ['mon', 'tue', 'wed', 'thu', 'fri'],
        startHour: '09:00',
        endHour: '17:00',
        payoutSchedule: 'weekly',
        bankAccount: null,
        bookingPolicy: {
          maxLessonsPerDay: 6,
          maxAdvanceBookingDays: 30,
          personalBufferMins: 0,
          requireManualConfirmation: false,
          bookingInstructions: '',
        },
        ...((settings?.teaching as Record<string, unknown>) ?? {}),
      },
      family: (settings?.family as Record<string, unknown>) ?? {
        requireApprovalForBookings: true,
        allowRecordingPlayback: true,
        weeklyProgressDigest: true,
      },
      paymentMethods: (settings?.paymentMethods as Record<string, unknown>) ?? {
        autopayEnabled: false,
        defaultCurrency: 'NGN',
        savedMethods: [],
      },
      catalog: {
        timezones: [
          { value: 'Africa/Lagos', label: 'West Africa Time (WAT) - Lagos' },
          { value: 'Europe/London', label: 'Greenwich Mean Time (GMT) - London' },
          { value: 'America/New_York', label: 'Eastern Time (ET) - New York' },
          { value: 'America/Toronto', label: 'Eastern Time (ET) - Toronto' },
          { value: 'UTC', label: 'Coordinated Universal Time (UTC)' },
          { value: 'Asia/Dubai', label: 'Gulf Standard Time (GST) - Dubai' },
          { value: 'Australia/Sydney', label: 'Australian Eastern Time (AET) - Sydney' },
        ],
        languages: [
          { value: 'en', label: 'English (US / International)' },
          { value: 'en-GB', label: 'English (UK)' },
          { value: 'fr', label: 'French (Français)' },
          { value: 'es', label: 'Spanish (Español)' },
        ],
        currencies: [
          { value: 'USD', label: 'USD ($) - US Dollar' },
          { value: 'GBP', label: 'GBP (£) - British Pound' },
          { value: 'EUR', label: 'EUR (€) - Euro' },
          { value: 'NGN', label: 'NGN (₦) - Nigerian Naira' },
          { value: 'CAD', label: 'CAD ($) - Canadian Dollar' },
        ],
        autoSaveIntervals: [
          { value: '15', label: 'Every 15 seconds' },
          { value: '30', label: 'Every 30 seconds' },
          { value: '60', label: 'Every 1 minute' },
          { value: '0', label: 'Manual only' },
        ],
        smoothingLevels: [
          { value: 'low', label: 'Low (Raw strokes)' },
          { value: 'medium', label: 'Medium (Balanced)' },
          { value: 'high', label: 'High (Calligraphic)' },
        ],
        lessonDurations: [
          { value: '30', label: '30 minutes' },
          { value: '45', label: '45 minutes' },
          { value: '60', label: '1 hour (60 mins)' },
          { value: '90', label: '1.5 hours (90 mins)' },
          { value: '120', label: '2 hours (120 mins)' },
        ],
        bufferTimes: [
          { value: '0', label: 'No buffer' },
          { value: '5', label: '5 minutes' },
          { value: '10', label: '10 minutes' },
          { value: '15', label: '15 minutes' },
          { value: '30', label: '30 minutes' },
        ],
        payoutSchedules: [
          { value: 'daily', label: 'Daily Instant Payouts' },
          { value: 'weekly', label: 'Weekly (Every Friday)' },
          { value: 'biweekly', label: 'Bi-weekly (1st & 15th)' },
          { value: 'monthly', label: 'Monthly (End of month)' },
        ],
        curriculums: [
          { value: 'cambridge', label: 'Cambridge International (IGCSE / A-Level)' },
          { value: 'ib', label: 'International Baccalaureate (IB)' },
          { value: 'nerdc', label: 'NERDC Nigerian National Curriculum' },
          { value: 'american', label: 'US Common Core / AP' },
          { value: 'montessori', label: 'Montessori Foundation' },
        ],
        digestDays: [
          { value: 'friday', label: 'Every Friday Afternoon' },
          { value: 'saturday', label: 'Every Saturday Morning' },
          { value: 'sunday', label: 'Every Sunday Evening' },
          { value: 'monday', label: 'Every Monday Morning' },
        ],
        aiTones: [
          { value: 'concise', label: 'Concise & Direct' },
          { value: 'balanced', label: 'Balanced & Clear' },
          { value: 'encouraging', label: 'Warm & Encouraging' },
          { value: 'detailed', label: 'Detailed & Pedagogical' },
        ],
      },
    };
  }

  async updateSettings(
    userId: string,
    body: Record<string, unknown>,
    deviceToken?: string,
  ) {
    if (typeof body.timezone === 'string' && body.timezone.trim()) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { timezone: body.timezone.trim() },
      });
    }

    const data: Record<string, unknown> = {};
    if (body.phoneNumber !== undefined) data.phoneNumber = body.phoneNumber;
    if (typeof body.locale === 'string') data.locale = body.locale;
    if (body.appearance !== undefined) data.appearance = body.appearance;
    if (body.notifications !== undefined) data.notifications = body.notifications;
    if (body.learningBoard !== undefined) data.learningBoard = body.learningBoard;
    if (body.audioVideo !== undefined) data.audioVideo = body.audioVideo;
    if (body.teaching !== undefined) data.teaching = body.teaching;
    if (body.family !== undefined) data.family = body.family;
    if (body.paymentMethods !== undefined) data.paymentMethods = body.paymentMethods;

    await this.prisma.userSettings.upsert({
      where: { userId },
      create: {
        userId,
        ...data,
      },
      update: data,
    });

    return this.getSettings(userId, deviceToken);
  }
}
