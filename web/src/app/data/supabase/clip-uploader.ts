import { inject, Injectable } from '@angular/core';
import type { DetailedError } from 'tus-js-client';
import { environment } from '../../../environments/environment';
import { AppError } from '../app-error';
import { SUPABASE } from './client';

/** The size of the parts that Supabase expects. */
const PART = 6 * 1024 * 1024;

/** Faster for files than the usual address. Local Supabase only has the usual one. */
const ENDPOINT =
  environment.supabaseUrl.replace('.supabase.co', '.storage.supabase.co') +
  '/storage/v1/upload/resumable';

/** What a rejected upload means, by its HTTP status. */
const REASONS: Record<number, string> = {
  401: 'session_expired',
  403: 'stage_closed', // the path was ours a moment ago
  413: 'clip_too_big',
  415: 'clip_format',
};

/** Uploads in parts, so that a phone that loses its connection for a moment does not start over. */
@Injectable({ providedIn: 'root' })
export class ClipUploader {
  private readonly supabase = inject(SUPABASE);

  async upload(path: string, file: File, progress: (part: number) => void): Promise<void> {
    const { Upload } = await import('tus-js-client');
    await new Promise<void>((resolve, reject) => {
      new Upload(file, {
        endpoint: ENDPOINT,
        chunkSize: PART,
        retryDelays: [0, 1000, 3000, 5000, 10_000],
        uploadDataDuringCreation: true,
        storeFingerprintForResuming: false, // every upload has its own path
        headers: { apikey: environment.supabaseKey },
        metadata: { bucketName: 'clips', objectName: path, contentType: file.type },
        // Asked for on every part: a slow upload can outlive the session's token.
        onBeforeRequest: async (request) => {
          const { data } = await this.supabase.auth.getSession();
          request.setHeader('Authorization', `Bearer ${data.session?.access_token}`);
        },
        onProgress: (sent, total) => progress(total ? sent / total : 0),
        onSuccess: () => resolve(),
        onError: (error) => reject(toAppError(error)),
      }).start();
    });
  }
}

function toAppError(error: Error | DetailedError): AppError {
  const status = 'originalResponse' in error ? error.originalResponse?.getStatus() : undefined;
  const code = status ? (REASONS[status] ?? 'unexpected') : 'network';
  return new AppError(code, { cause: error });
}
