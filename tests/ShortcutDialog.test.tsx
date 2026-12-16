import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ShortcutDialog } from '../src/components/ShortcutDialog';

describe('ShortcutDialog', () => {
  it('validates the URL and submits a normalized shortcut', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<ShortcutDialog mode="add" onSubmit={onSubmit} onClose={() => undefined} />);

    const titleInput = screen.getByLabelText('名称');
    const urlInput = screen.getByLabelText('网址');
    expect(titleInput).toHaveFocus();

    await user.type(urlInput, 'javascript:alert(1)');
    await user.click(screen.getByRole('button', { name: '添加' }));
    expect(screen.getByRole('alert')).toHaveTextContent('只支持 http:// 或 https:// 网址');
    expect(onSubmit).not.toHaveBeenCalled();

    await user.clear(urlInput);
    await user.type(urlInput, 'github.com');
    await user.click(screen.getByRole('button', { name: '添加' }));
    expect(onSubmit).toHaveBeenCalledWith({
      title: 'github.com',
      url: 'https://github.com/',
    });
  });

  it('uses the typed title and keeps http URLs', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<ShortcutDialog mode="add" onSubmit={onSubmit} onClose={() => undefined} />);
    await user.type(screen.getByLabelText('名称'), '  我的站点  ');
    await user.type(screen.getByLabelText('网址'), 'http://example.com/path');
    await user.click(screen.getByRole('button', { name: '添加' }));
    expect(onSubmit).toHaveBeenCalledWith({
      title: '我的站点',
      url: 'http://example.com/path',
    });
  });

  it('shows existing values in edit mode and closes via cancel', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSubmit = vi.fn();
    render(
      <ShortcutDialog
        mode="edit"
        initial={{ id: 'github', title: 'GitHub', url: 'https://github.com/' }}
        onSubmit={onSubmit}
        onClose={onClose}
      />,
    );
    expect(screen.getByLabelText('名称')).toHaveValue('GitHub');
    expect(screen.getByLabelText('网址')).toHaveValue('https://github.com/');
    expect(screen.getByRole('button', { name: '保存' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '取消' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('closes on Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<ShortcutDialog mode="add" onSubmit={() => undefined} onClose={onClose} />);
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
