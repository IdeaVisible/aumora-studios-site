import { BlobPreconditionFailedError, del, get, put } from '@vercel/blob';

export const blobStore = {
  async read(key) {
    const result = await get(key, { access: 'private', useCache: false });
    if (!result) return null;
    if (result.statusCode !== 200 || !result.stream) throw new Error('Blob read failed.');
    return {
      revision: result.blob.etag,
      value: await new Response(result.stream).json(),
    };
  },

  async write(key, expected, value, ttlDays) {
    try {
      const { etag } = await put(key, JSON.stringify(value), {
        access: 'private',
        contentType: 'application/json',
        addRandomSuffix: false,
        allowOverwrite: expected !== null,
        ...(expected !== null && { ifMatch: expected }),
        ...(ttlDays && { ttlDays }),
      });
      return etag;
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError) return null;
      // Creating a blob with an occupied pathname uses the SDK's generic error.
      if (expected === null && (await this.read(key))) return null;
      throw error;
    }
  },

  async remove(key) {
    await del(key);
  },
};
