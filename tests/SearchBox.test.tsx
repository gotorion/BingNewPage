import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchBox } from '../src/components/SearchBox';
import { buildSearchUrl, navigateToUrl } from '../src/features/search/search';

vi.mock('../src/features/search/search', async (importActual) => {
  const actual = await importActual<typeof import('../src/features/search/search')>();
  return { ...actual, navigateToUrl: vi.fn() };
});

beforeEach(() => {
  vi.mocked(navigateToUrl).mockClear();
});

describe('SearchBox', () => {
  it('autofocuses and shows the Bing placeholder', () => {
    render(<SearchBox />);
    const input = screen.getByRole('textbox', { name: '在 Bing 上搜索或输入网址' });
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('placeholder', '在 Bing 上搜索，或输入网址…');
  });

  it('searches Bing in the current tab', async () => {
    const user = userEvent.setup();
    render(<SearchBox />);
    const input = screen.getByRole('textbox');
    await user.type(input, '当前标签页 React 😀');
    await user.keyboard('{Enter}');
    expect(navigateToUrl).toHaveBeenCalledWith(buildSearchUrl('当前标签页 React 😀'));
  });

  it('opens explicit URLs directly', async () => {
    const user = userEvent.setup();
    render(<SearchBox />);
    await user.type(screen.getByRole('textbox'), 'https://example.com/docs?q=1');
    await user.keyboard('{Enter}');
    expect(navigateToUrl).toHaveBeenCalledWith('https://example.com/docs?q=1');
  });

  it('clears with the clear button and with Escape', async () => {
    const user = userEvent.setup();
    render(<SearchBox />);
    const input = screen.getByRole('textbox');
    await user.type(input, 'hello');
    expect(screen.getByRole('button', { name: '清空搜索内容' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '清空搜索内容' }));
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();

    await user.type(input, 'again');
    await user.keyboard('{Escape}');
    expect(input).toHaveValue('');
  });

  it('does not submit while an IME composition is active', () => {
    render(<SearchBox />);
    const input = screen.getByRole('textbox');
    const form = input.closest('form')!;
    fireEvent.change(input, { target: { value: '新标签页' } });
    fireEvent.compositionStart(input);
    fireEvent.submit(form);
    expect(navigateToUrl).not.toHaveBeenCalled();
    fireEvent.compositionEnd(input);
    fireEvent.submit(form);
    expect(navigateToUrl).toHaveBeenCalledTimes(1);
    expect(vi.mocked(navigateToUrl).mock.calls[0][0]).toBe(buildSearchUrl('新标签页'));
  });

  it('focuses the search input with Ctrl+K or /', async () => {
    const user = userEvent.setup();
    render(
      <div>
        <button type="button">别处</button>
        <SearchBox />
      </div>,
    );
    const input = screen.getByRole('textbox');
    const other = screen.getByRole('button', { name: '别处' });
    other.focus();
    expect(input).not.toHaveFocus();
    await user.keyboard('/');
    expect(input).toHaveFocus();
    other.focus();
    await user.keyboard('{Control>}k{/Control}');
    expect(input).toHaveFocus();
  });

  it('ignores global shortcuts while disabled', async () => {
    const user = userEvent.setup();
    render(<SearchBox shortcutsEnabled={false} />);
    const input = screen.getByRole('textbox');
    input.blur();
    expect(document.activeElement).toBe(document.body);
    await user.keyboard('{Control>}k{/Control}');
    expect(input).not.toHaveFocus();
  });
});
