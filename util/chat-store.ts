import { existsSync, mkdirSync } from 'fs';
import { readFile, writeFile } from 'fs/promises';
import path from 'path';
import type { UIMessage } from 'ai';

function getChatDir(): string {
  return path.join(process.cwd(), '.chats');
}

function getChatFile(chatId: string): string {
  const dir = getChatDir();
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return path.join(dir, `${chatId}.json`);
}

export async function loadChat(chatId: string): Promise<UIMessage[]> {
  try {
    const file = getChatFile(chatId);
    const content = await readFile(file, 'utf8');
    return JSON.parse(content) as UIMessage[];
  } catch {
    return [];
  }
}

export async function saveChat({ chatId, messages }: { chatId: string; messages: UIMessage[] }): Promise<void> {
  const file = getChatFile(chatId);
  await writeFile(file, JSON.stringify(messages, null, 2), 'utf8');
}

