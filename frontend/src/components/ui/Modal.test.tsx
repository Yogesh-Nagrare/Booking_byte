import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Modal } from './Modal';

describe('Modal', () => {
  it('renders an accessible dialog with the title and content', () => {
    render(
      <Modal title="Book Jazz Night" onClose={() => {}}>
        <p>Body text</p>
      </Modal>,
    );
    expect(screen.getByRole('dialog', { name: 'Book Jazz Night' })).toBeInTheDocument();
    expect(screen.getByText('Body text')).toBeInTheDocument();
  });

  it('moves focus into the dialog', () => {
    render(
      <Modal title="Title" onClose={() => {}}>
        <p>Body</p>
      </Modal>,
    );
    expect(screen.getByRole('dialog')).toHaveFocus();
  });

  it('closes on Escape', async () => {
    const onClose = vi.fn();
    render(
      <Modal title="Title" onClose={onClose}>
        <p>Body</p>
      </Modal>,
    );
    await userEvent.setup().keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when the backdrop is clicked but not when the panel is', () => {
    const onClose = vi.fn();
    render(
      <Modal title="Title" onClose={onClose}>
        <p>Body</p>
      </Modal>,
    );
    fireEvent.mouseDown(screen.getByText('Body'));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.mouseDown(screen.getByRole('dialog').parentElement!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('returns focus to the previously focused element on close', () => {
    const { rerender } = render(<button>Opener</button>);
    screen.getByRole('button', { name: 'Opener' }).focus();

    rerender(
      <>
        <button>Opener</button>
        <Modal title="Title" onClose={() => {}}>
          <p>Body</p>
        </Modal>
      </>,
    );
    expect(screen.getByRole('dialog')).toHaveFocus();

    rerender(<button>Opener</button>);
    expect(screen.getByRole('button', { name: 'Opener' })).toHaveFocus();
  });
});