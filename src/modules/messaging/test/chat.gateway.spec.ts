import { ChatGateway } from '../presentation/gateways/chat.gateway';

describe('ChatGateway', () => {
  let mockServer: any;

  beforeEach(() => {
    mockServer = {
      to: jest.fn().mockReturnThis(),
      emit: jest.fn(),
    };
  });

  it('should broadcast message to conversation room', () => {
    const gateway = new ChatGateway();
    gateway.server = mockServer;

    gateway.broadcastMessage('conv-1', { text: 'Hello class' });

    expect(mockServer.to).toHaveBeenCalledWith('conversation:conv-1');
    expect(mockServer.emit).toHaveBeenCalledWith('chat:new_message', {
      text: 'Hello class',
    });
  });

  it('should reject joining a conversation when user is not a participant', async () => {
    const mockRepo: any = {
      findById: jest.fn().mockResolvedValue({ participants: ['user-1'] }),
    };
    const gateway = new ChatGateway(mockRepo);
    const client = {
      auth: { userId: 'user-2' },
      join: jest.fn(),
    } as any;

    const result = await gateway.handleJoinConversation(client, {
      conversationId: 'conv-1',
    });

    expect(result).toHaveProperty('error');
    expect(client.join).not.toHaveBeenCalled();
  });

  it('should join conversation room when user is a participant', async () => {
    const mockRepo: any = {
      findById: jest.fn().mockResolvedValue({ participants: ['user-1', 'user-2'] }),
    };
    const gateway = new ChatGateway(mockRepo);
    const client = {
      auth: { userId: 'user-2' },
      join: jest.fn(),
    } as any;

    const result = await gateway.handleJoinConversation(client, {
      conversationId: 'conv-1',
    });

    expect(result).toEqual({ status: 'ok' });
    expect(client.join).toHaveBeenCalledWith('conversation:conv-1');
  });
});
