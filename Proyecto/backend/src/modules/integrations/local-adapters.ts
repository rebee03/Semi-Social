import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export interface ImageStorage {
  save(input: { ownerId: string; category: 'profile' | 'post'; filename: string; data: Buffer }): Promise<{
    key: string;
    contentType: string;
    size: number;
  }>;
}

export interface ImageAnalyzer {
  analyze(imageKey: string): Promise<string[]>;
}

export interface Translator {
  translate(text: string, targetLanguage: string): Promise<string>;
}

export interface FacultyBot {
  answer(message: string): Promise<string>;
}

const uploadRoot = path.join(__dirname, '../../../uploads');

function extensionFor(filename: string): string {
  const extension = path.extname(filename).toLowerCase();
  return ['.jpg', '.jpeg', '.png', '.gif', '.webp'].includes(extension)
    ? extension
    : '.bin';
}

export const localImageStorage: ImageStorage = {
  async save({ ownerId, category, filename, data }) {
    const key = `${category}/${ownerId}/${randomUUID()}${extensionFor(filename)}`;
    const absolutePath = path.join(uploadRoot, key);
    await fs.mkdir(path.dirname(absolutePath), { recursive: true });
    await fs.writeFile(absolutePath, data);

    return {
      key,
      contentType: extensionFor(filename) === '.bin' ? 'application/octet-stream' : `image/${extensionFor(filename).slice(1)}`,
      size: data.length
    };
  }
};

export const localImageAnalyzer: ImageAnalyzer = {
  async analyze(_imageKey) {
    // Rekognition reemplazara este adaptador en la fase AWS.
    return [];
  }
};

export const localTranslator: Translator = {
  async translate(text, targetLanguage) {
    if (targetLanguage === 'es') {
      return text;
    }

    return `[${targetLanguage}] ${text}`;
  }
};

export const localFacultyBot: FacultyBot = {
  async answer(message) {
    const normalized = message.toLowerCase();

    if (normalized.includes('horario')) {
      return 'Consulta el horario oficial de la Facultad de Ingenieria en sus canales institucionales.';
    }

    if (normalized.includes('inscripcion') || normalized.includes('inscripcion')) {
      return 'Para inscripciones revisa las fechas publicadas por la Facultad de Ingenieria.';
    }

    return 'Puedo orientarte sobre horarios, inscripciones y preguntas frecuentes de la Facultad de Ingenieria.';
  }
};
