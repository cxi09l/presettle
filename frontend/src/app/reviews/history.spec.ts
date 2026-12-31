import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { ReviewApi } from '../api/review-api';
import { Page, ReviewSummary } from '../api/review.models';
import { History } from './history';

describe('History', () => {
  const summary: ReviewSummary = {
    screeningId: 'a1',
    endToEndId: 'E2E-1',
    amount: 9500,
    currency: 'USD',
    debtorName: 'Alex Example',
    debtorAccount: 'USABA:500000001/100200300',
    creditorName: 'Sam Sample',
    creditorAccount: 'USABA:500000002/400500600',
    rules: ['NEW_PAYEE'],
    status: 'PENDING',
    screenedAt: '2026-12-21T10:00:00Z',
    decidedBy: null,
    decidedAt: null,
  };

  const pageOf = (total: number, page = 0): Page<ReviewSummary> => ({ items: [summary], total, page, size: 20 });

  function render(list: ReturnType<typeof vi.fn>) {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: ReviewApi, useValue: { list } }] });
    const fixture = TestBed.createComponent(History);
    const text = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    };
    const pager = () => {
      const buttons = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.pager button')] as HTMLButtonElement[];
      return { previous: buttons[0], next: buttons[1] };
    };
    const search = (q: string, status: string) => {
      fixture.detectChanges();
      const element = fixture.nativeElement as HTMLElement;
      const field = element.querySelector('input[formControlName="q"]') as HTMLInputElement;
      const select = element.querySelector('select[formControlName="status"]') as HTMLSelectElement;
      const form = element.querySelector('form.filters') as HTMLFormElement;
      const button = element.querySelector('form.filters button[type="submit"]') as HTMLButtonElement;
      field.value = q;
      field.dispatchEvent(new window.Event('input', { bubbles: true }));
      select.value = status;
      select.dispatchEvent(new window.Event('change', { bubbles: true }));
      fixture.detectChanges();
      form.requestSubmit(button);
      fixture.detectChanges();
    };
    return { fixture, text, pager, search };
  }

  it('asks for the first page of twenty cases on load', () => {
    const list = vi.fn().mockReturnValue(of(pageOf(1)));
    const { text } = render(list);

    expect(list).toHaveBeenCalledWith({ q: '', status: undefined, page: 0, size: 20 });
    expect(text()).toContain('1 case(s)');
  });

  it('sends the search text and the status, and leaves an empty status out', () => {
    const list = vi.fn().mockReturnValue(of(pageOf(1)));
    const { search } = render(list);

    search('E2E-1', 'APPROVED');
    expect(list).toHaveBeenLastCalledWith({ q: 'E2E-1', status: 'APPROVED', page: 0, size: 20 });

    search('E2E-1', '');
    expect(list).toHaveBeenLastCalledWith({ q: 'E2E-1', status: undefined, page: 0, size: 20 });
  });

  it('disables Previous on the first page and Next on the last', () => {
    const list = vi.fn().mockReturnValue(of(pageOf(45)));
    const { fixture, text, pager } = render(list);

    expect(text()).toContain('Page 1 of 3');
    expect(pager().previous.disabled).toBe(true);
    expect(pager().next.disabled).toBe(false);

    list.mockReturnValue(of(pageOf(45, 1)));
    pager().next.click();
    fixture.detectChanges();
    expect(list).toHaveBeenLastCalledWith({ q: '', status: undefined, page: 1, size: 20 });

    list.mockReturnValue(of(pageOf(45, 2)));
    pager().next.click();
    fixture.detectChanges();
    expect(list).toHaveBeenLastCalledWith({ q: '', status: undefined, page: 2, size: 20 });

    expect(text()).toContain('Page 3 of 3');
    expect(pager().previous.disabled).toBe(false);
    expect(pager().next.disabled).toBe(true);
  });

  it('returns to the previous page from the last page', () => {
    const list = vi.fn().mockReturnValue(of(pageOf(45, 2)));
    const { fixture, text, pager } = render(list);

    expect(text()).toContain('Page 3 of 3');
    expect(pager().previous.disabled).toBe(false);
    expect(pager().next.disabled).toBe(true);

    list.mockReturnValue(of(pageOf(45, 1)));
    pager().previous.click();
    fixture.detectChanges();

    expect(list).toHaveBeenLastCalledWith({ q: '', status: undefined, page: 1, size: 20 });
    expect(text()).toContain('Page 2 of 3');
    expect(pager().previous.disabled).toBe(false);
    expect(pager().next.disabled).toBe(false);
  });

  it('asks for the search and the page the URL carries', async () => {
    const list = vi.fn().mockReturnValue(of(pageOf(45, 1)));
    // A route for /history, so the URL the analyst reloads is a real one; the component is created below.
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'history', children: [] }]), { provide: ReviewApi, useValue: { list } }],
    });
    await TestBed.inject(Router).navigateByUrl('/history?q=E2E-1&status=APPROVED&page=1');
    const fixture = TestBed.createComponent(History);
    fixture.detectChanges();

    expect(list).toHaveBeenCalledWith({ q: 'E2E-1', status: 'APPROVED', page: 1, size: 20 });
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Page 2 of 3');
  });

  it('keeps the search and the page in the URL, and leaves an empty one out', async () => {
    const list = vi.fn().mockReturnValue(of(pageOf(45)));
    const { fixture, search } = render(list);
    const router = TestBed.inject(Router);

    search('E2E-1', 'APPROVED');
    await fixture.whenStable();
    expect(router.url).toContain('q=E2E-1');
    expect(router.url).toContain('status=APPROVED');

    search('', '');
    await fixture.whenStable();
    expect(router.url).not.toContain('q=');
    expect(router.url).not.toContain('status=');
    expect(router.url).not.toContain('page=');
  });

  it('says so when the history cannot be loaded', () => {
    const list = vi.fn().mockReturnValue(throwError(() => new Error('down')));
    const { text } = render(list);

    expect(text()).toContain('Could not load the history.');
  });
});
