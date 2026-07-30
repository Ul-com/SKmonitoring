import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OnEvent } from '@nestjs/event-emitter';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import type { JwtPayload } from '@/auth/types/jwt-payload.type';

const nodeRoom = (nodeId: string) => `node:${nodeId}`;
// Общая комната для событий, которые не привязаны к открытому в данный момент узлу
// (лента аварий, живая телеметрия на дашборде).
const GLOBAL_ROOM = 'global';

@WebSocketGateway({
  cors: { origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173', credentials: true },
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  handleConnection(client: Socket) {
    const token = client.handshake.auth?.token as string | undefined;
    if (!token) {
      client.disconnect();
      return;
    }

    try {
      const payload = this.jwt.verify<JwtPayload>(token, {
        secret: this.config.get<string>('jwt.accessSecret'),
      });
      client.data.userId = payload.sub;
      // Все авторизованные клиенты подписаны на общие события (аварии, живая телеметрия дашборда).
      client.join(GLOBAL_ROOM);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.debug(`Клиент отключился: ${client.id}`);
  }

  @SubscribeMessage('join_node')
  handleJoinNode(@ConnectedSocket() client: Socket, @MessageBody() nodeId: string) {
    client.join(nodeRoom(nodeId));
  }

  @SubscribeMessage('leave_node')
  handleLeaveNode(@ConnectedSocket() client: Socket, @MessageBody() nodeId: string) {
    client.leave(nodeRoom(nodeId));
  }

  @OnEvent('device.state.updated')
  handleDeviceStateUpdated(payload: { nodeId: string; deviceId: string; state: unknown }) {
    this.server.to([nodeRoom(payload.nodeId), GLOBAL_ROOM]).emit('device:state', payload);
  }

  @OnEvent('device.command.executed')
  handleDeviceCommandExecuted(payload: { nodeId: string; deviceId: string; command: string }) {
    this.server.to(nodeRoom(payload.nodeId)).emit('device:command', payload);
  }

  @OnEvent('alert.triggered')
  handleAlertTriggered(payload: { nodeId: string; [key: string]: unknown }) {
    this.server.to([nodeRoom(payload.nodeId), GLOBAL_ROOM]).emit('alert:triggered', payload);
  }

  @OnEvent('alert.resolved')
  handleAlertResolved(payload: { nodeId: string; [key: string]: unknown }) {
    this.server.to([nodeRoom(payload.nodeId), GLOBAL_ROOM]).emit('alert:resolved', payload);
  }
}
