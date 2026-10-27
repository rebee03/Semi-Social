import type { PoolClient } from 'pg';
import { pool } from '../database/pool';
import { CHAT_NOTIFICATION_CHANNEL, type ChatMessage } from '../modules/chat/chat.service';

export class ChatNotificationSubscriber {
  private client?: PoolClient;
  private stopped = false;
  private reconnectTimer?: NodeJS.Timeout;

  constructor(private readonly onMessage: (message: ChatMessage) => void) {}

  async start(): Promise<void> {
    this.stopped = false;
    await this.connect();
  }

  private async connect(): Promise<void> {
    if (this.stopped) return;

    try {
      const client = await pool.connect();
      this.client = client;
      client.on('notification', (notification) => {
        if (notification.channel !== CHAT_NOTIFICATION_CHANNEL || !notification.payload) return;
        try {
          this.onMessage(JSON.parse(notification.payload) as ChatMessage);
        } catch {
          // Una notificacion ajena o malformada no debe detener el listener.
        }
      });
      client.on('error', () => this.scheduleReconnect());
      await client.query(`LISTEN ${CHAT_NOTIFICATION_CHANNEL}`);
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    this.client?.release(true);
    this.client = undefined;
    if (this.stopped || this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = undefined;
      void this.connect();
    }, 1_000);
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.client) {
      await this.client.query(`UNLISTEN ${CHAT_NOTIFICATION_CHANNEL}`).catch(() => undefined);
      this.client.release();
      this.client = undefined;
    }
  }
}
