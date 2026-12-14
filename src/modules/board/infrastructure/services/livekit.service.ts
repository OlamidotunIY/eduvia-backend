import { Injectable, Logger } from '@nestjs/common';
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';

export interface IssueLiveKitTokenInput {
  roomName: string;
  identity: string;
  name: string;
  role: 'teacher' | 'student';
}

export interface IssueLiveKitTokenResult {
  token: string;
  url: string;
  roomName: string;
  role: 'teacher' | 'student';
}

@Injectable()
export class LiveKitService {
  private readonly logger = new Logger(LiveKitService.name);

  private getApiKey(): string {
    return process.env.LIVEKIT_API_KEY?.trim() || 'devkey';
  }

  private getApiSecret(): string {
    return (
      process.env.LIVEKIT_API_SECRET?.trim() ||
      'secret'
    );
  }

  /** Internal HTTP/WS URL for backend RoomServiceClient calls */
  private getInternalHttpUrl(): string {
    const raw =
      process.env.LIVEKIT_URL?.trim() || 'http://livekit:7880';
    return raw.replace(/^ws:/i, 'http:').replace(/^wss:/i, 'https:');
  }

  /** Public WSS URL returned to browser clients */
  private getPublicWsUrl(): string {
    return (
      process.env.LIVEKIT_PUBLIC_URL?.trim() ||
      'wss://api.eduvia.name.ng/livekit'
    );
  }

  async issueToken(
    input: IssueLiveKitTokenInput,
  ): Promise<IssueLiveKitTokenResult> {
    const token = new AccessToken(this.getApiKey(), this.getApiSecret(), {
      identity: input.identity,
      name: input.name,
      metadata: JSON.stringify({ role: input.role }),
      ttl: '6h',
    });

    token.addGrant({
      room: input.roomName,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
      roomAdmin: input.role === 'teacher',
    });

    const jwt = await token.toJwt();
    return {
      token: jwt,
      url: this.getPublicWsUrl(),
      roomName: input.roomName,
      role: input.role,
    };
  }

  async muteParticipantTrack(params: {
    roomName: string;
    targetIdentity: string;
    trackSid: string;
    muted: boolean;
  }): Promise<{ ok: boolean }> {
    try {
      const client = new RoomServiceClient(
        this.getInternalHttpUrl(),
        this.getApiKey(),
        this.getApiSecret(),
      );
      await client.mutePublishedTrack(
        params.roomName,
        params.targetIdentity,
        params.trackSid,
        params.muted,
      );
      return { ok: true };
    } catch (error) {
      this.logger.warn(
        `Failed to mute LiveKit track ${params.trackSid} in ${params.roomName}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return { ok: false };
    }
  }
}
