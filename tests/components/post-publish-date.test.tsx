import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { PostEditor } from '@/components/admin/post-editor';
import { createPost, updatePost } from '@/lib/actions/posts';

vi.mock('@/lib/actions/posts', () => ({
  createPost: vi.fn(),
  updatePost: vi.fn(),
  deletePost: vi.fn(),
  searchPublishedPosts: vi.fn(),
}));
vi.mock('@/components/admin/editor-media-modal', () => ({ default: () => null }));
vi.mock('@/components/admin/post-credits-picker', () => ({ PostCreditsPicker: () => null }));

// Built from local parts so the expected input text is the same in any time zone.
const post = {
  id: 'a',
  title: 'A',
  slug: 'a',
  content: '',
  excerpt: '',
  status: 'draft' as const,
  featuredImage: null,
  createdAt: new Date(2026, 0, 5, 9, 30, 45),
  updatedAt: new Date(2026, 0, 6),
};

const field = () => screen.getByLabelText('Publish date') as HTMLInputElement;
const save = () => fireEvent.click(screen.getByRole('button', { name: /(Update|Save) Post/ }));
const change = (value: string) => fireEvent.change(field(), { target: { value } });
const sentDate = () => vi.mocked(updatePost).mock.lastCall![1].createdAt;

beforeEach(() => {
  vi.mocked(updatePost).mockResolvedValue({ success: true });
  vi.mocked(createPost).mockResolvedValue({ success: true, id: 'n', slug: 'n' });
});

describe('publish date field', () => {
  it('test_R1_K1 shows the post date in browser time', () => {
    render(<PostEditor type="post" post={post as never} />);

    expect(field().value).toBe('2026-01-05T09:30');
  });

  it('test_R1 is not on the page editor', () => {
    render(<PostEditor type="page" />);

    expect(screen.queryByLabelText('Publish date')).toBeNull();
  });

  it('test_R3 does not send an untouched date', async () => {
    render(<PostEditor type="post" post={post as never} />);
    save();

    await waitFor(() => expect(updatePost).toHaveBeenCalled());
    expect(sentDate()).toBeUndefined();
  });

  it('test_R2 sends a date-only edit, and sends it again when changed back', async () => {
    render(<PostEditor type="post" post={post as never} />);
    change('2026-02-01T08:00');
    save();
    await waitFor(() => expect(screen.getByText('Saved successfully!')).toBeInTheDocument());
    expect(sentDate()).toEqual(new Date(2026, 1, 1, 8, 0));

    change('2026-01-05T09:30');
    save();
    await waitFor(() => expect(updatePost).toHaveBeenCalledTimes(2));
    expect(sentDate()).toEqual(new Date(2026, 0, 5, 9, 30));
  });

  it('test_R3 sends a changed date once, not with every later save', async () => {
    render(<PostEditor type="post" post={post as never} />);
    change('2026-02-01T08:00');
    save();
    await waitFor(() => expect(screen.getByText('Saved successfully!')).toBeInTheDocument());

    save();
    await waitFor(() => expect(updatePost).toHaveBeenCalledTimes(2));
    expect(sentDate()).toBeUndefined();
    expect(field().value).toBe('2026-02-01T08:00');
  });

  it('test_R1 shows the post date again after an emptied field is left', () => {
    render(<PostEditor type="post" post={post as never} />);
    change('');
    fireEvent.blur(field());

    expect(field().value).toBe('2026-01-05T09:30');
  });

  it('test_R4 a new post with an empty field sends no date', async () => {
    render(<PostEditor type="post" />);
    fireEvent.change(screen.getByPlaceholderText(/title/i), { target: { value: 'New' } });
    save();

    await waitFor(() => expect(createPost).toHaveBeenCalled());
    expect(vi.mocked(createPost).mock.lastCall![0].createdAt).toBeUndefined();
  });
});
