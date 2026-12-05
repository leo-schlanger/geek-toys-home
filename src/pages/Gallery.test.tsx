import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ssrPageData } from '@/lib/page-data'
import Gallery from './Gallery'

vi.mock('@/components/Navbar', () => ({ default: () => null }))
vi.mock('@/components/Footer', () => ({ default: () => null }))

const album = {
  id: 'a1',
  name: 'K-pop Night',
  slug: 'kpop-night',
  description: null,
  eventDate: null,
  coverUrl: null,
  photoCount: 1,
  photos: [{ id: 'f1', albumId: 'a1', url: 'https://api.test/a.jpg', caption: null, sortOrder: 0 }],
}

type Answer = 'ok' | 404 | 500 | 'network'

function mockAlbumFetch(answers: Answer[]) {
  const queue = [...answers]
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      const a = queue.length > 1 ? queue.shift()! : queue[0]
      if (a === 'network') throw new TypeError('Failed to fetch')
      if (a === 'ok') return new Response(JSON.stringify(album), { status: 200 })
      return new Response('{}', { status: a })
    })
  )
}

function robots() {
  return document.querySelector('meta[name="robots"]')?.getAttribute('content') ?? ''
}

function renderAlbum() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/galeria/kpop-night']}>
        <Routes>
          <Route path="/galeria/:slug" element={<Gallery />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('album page: only a 404 from the API makes it noindex', () => {
  beforeEach(() => {
    document.head.innerHTML = '<meta name="robots" content="index, follow" />'
    delete ssrPageData['album-data']
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    delete ssrPageData['album-data']
  })

  // Every API answer × with or without the copy the build wrote into the page.
  const cases: { answer: Answer; built: boolean; noindex: boolean; text: RegExp }[] = [
    { answer: 'ok', built: false, noindex: false, text: /K-pop Night/ },
    { answer: 404, built: false, noindex: true, text: /Álbum não encontrado/ },
    { answer: 500, built: false, noindex: false, text: /Não foi possível carregar o álbum/ },
    { answer: 'network', built: false, noindex: false, text: /Não foi possível carregar o álbum/ },
    { answer: 'ok', built: true, noindex: false, text: /K-pop Night/ },
    { answer: 404, built: true, noindex: false, text: /K-pop Night/ },
    { answer: 500, built: true, noindex: false, text: /K-pop Night/ },
    { answer: 'network', built: true, noindex: false, text: /K-pop Night/ },
  ]
  it.each(cases)('API $answer, built copy $built → noindex $noindex', async (c) => {
    if (c.built) ssrPageData['album-data'] = album
    mockAlbumFetch([c.answer])
    renderAlbum()
    await waitFor(() => expect(fetch).toHaveBeenCalled())
    expect((await screen.findAllByText(c.text)).length).toBeGreaterThan(0)
    await new Promise((r) => setTimeout(r, 20))
    expect(robots().includes('noindex')).toBe(c.noindex)
  })

  it('retries after a failure without passing through «não encontrado»', async () => {
    mockAlbumFetch(['network', 'ok'])
    renderAlbum()
    fireEvent.click(await screen.findByRole('button', { name: /Tentar de novo/ }))
    expect((await screen.findAllByText(/K-pop Night/)).length).toBeGreaterThan(0)
    expect(screen.queryByText(/Álbum não encontrado/)).not.toBeInTheDocument()
    expect(robots()).not.toMatch(/noindex/)
  })
})
