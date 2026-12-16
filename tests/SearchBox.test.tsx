import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SearchBox } from '../src/components/SearchBox';
import { buildSearchUrl } from '../src/features/search/search';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('SearchBox', () => {
  it('autofocuses and shows the Bing placeholder', () => {
    render(<SearchBox openInNewTab={false} />);
    const input = screen.getByRole('textbox', { name: '在 Bing 上搜索或输入网址' });
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('placeholder', '在 Bing 上搜索，或输入网址…');
  });

  it('searches Bing in a new tab when configured', async () => {
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    render(<SearchBox openInNewTab />);
    const input = screen.getByRole('textbox');
    await user.type(input, '新标签页 React 😀');
    await user.keyboard('{Enter}');
    expect(openSpy).toHaveBeenCalledWith(
      buildSearchUrl('新标签页 React 😀'),
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('opens explicit URLs directly', async () => {
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    render(<SearchBox openInNewTab />);
    await user.type(screen.getByRole('textbox'), 'https://example.com/docs?q=1');
    await user.keyboard('{Enter}');
    expect(openSpy).toHaveBeenCalledWith(
      'https://example.com/docs?q=1',
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('clears with the clear button and with Escape', async () => {
    const user = userEvent.setup();
    render(<SearchBox openInNewTab />);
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
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    render(<SearchBox openInNewTab />);
    const input = screen.getByRole('textbox');
    const form = input.closest('form')!;
    fireEvent.change(input, { target: { value: '新标签页' } });
    fireEvent.compositionStart(input);
    fireEvent.submit(form);
    expect(openSpy).not.toHaveBeenCalled();
    fireEvent.compositionEnd(input);
    fireEvent.submit(form);
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(openSpy.mock.calls[0][0]).toBe(buildSearchUrl('新标签页'));
  });

  it('focuses the search input with Ctrl+K or /', async () => {
    const user = userEvent.setup();
    render(
      <div>
        <button type="button">别处</button>
        <SearchBox openInNewTab />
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
    render(<SearchBox openInNewTab shortcutsEnabled={false} />);
    const input = screen.getByRole('textbox');
    input.blur();
    expect(document.activeElement).toBe(document.body);
    await user.keyboard('{Control>}k{/Control}');
    expect(input).not.toHaveFocus();
  });
});
