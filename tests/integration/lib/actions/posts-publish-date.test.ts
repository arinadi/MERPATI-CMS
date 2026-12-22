// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { eq } from 'drizzle-orm';
import { revalidateTag } from 'next/cache';
import { auth } from '@/auth';
import { posts, users } from '@/db/schema';
import { createTestDb } from '@/tests/helpers/pglite-db';
import { createPost, updatePost } from '@/lib/actions/posts';

const current = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock('@/db', () => ({
  db: new Proxy({}, { get: (_target, prop) => Reflect.get(current.db as object, prop) }),
}));

let testDb: Awaited<ReturnType<typeof createTestDb>>;
const ORIGINAL = new Date('2026-01-05T02:30:45Z');
const CHOSEN = new Date('2025-11-20T10:00:00Z');

const postById = async (id: string) =>
  (await testDb.db.select().from(posts).where(eq(posts.id, id)))[0];

beforeEach(async () => {
  testDb = await createTestDb();
  current.db = testDb.db;
  await testDb.db.insert(users).values({ id: 'writer', name: 'Wati', email: 'wati@example.com' });
  await testDb.db.insert(posts).values({ id: 'a', title: 'A', slug: 'a', createdAt: ORIGINAL });
  vi.mocked(auth).mockResolvedValue({ user: { id: 'writer' } } as never);
});

afterEach(async () => {
  await testDb.close();
});

describe('publish date', () => {
  it('test_R2 update stores the chosen date and refreshes the post cache', async () => {
    await updatePost('a', { createdAt: CHOSEN });

    expect((await postById('a')).createdAt).toEqual(CHOSEN);
    expect(revalidateTag).toHaveBeenCalledWith('posts', 'default');
  });

  it('test_R3_K2 update without a date keeps the old one', async () => {
    await updatePost('a', { title: 'B' });

    expect((await postById('a')).createdAt).toEqual(ORIGINAL);
  });

  it('test_R2 create stores the chosen date', async () => {
    const created = await createPost({ title: 'New', createdAt: CHOSEN });

    expect((await postById(created.id!)).createdAt).toEqual(CHOSEN);
  });

  it('test_R4 create without a date uses the current time', async () => {
    const created = await createPost({ title: 'New' });

    const age = Date.now() - (await postById(created.id!)).createdAt.getTime();
    expect(Math.abs(age)).toBeLessThan(24 * 60 * 60 * 1000);
  });

  it.each([new Date('nope'), null, new Date('0002-01-05T00:00:00Z')])('test_R5 rejects the invalid date %s and saves nothing', async (bad) => {
    const updated = await updatePost('a', { title: 'B', createdAt: bad as Date });
    const created = await createPost({ title: 'New', createdAt: bad as Date });

    expect(updated.error).toBe('Invalid publish date');
    expect(created.error).toBe('Invalid publish date');
    expect(await testDb.db.select().from(posts)).toHaveLength(1);
    expect((await postById('a')).title).toBe('A');
  });
});
