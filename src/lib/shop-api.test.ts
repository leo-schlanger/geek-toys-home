import { describe, it, expect, vi, afterEach } from 'vitest'
import { fetchCategories } from './shop-api'

afterEach(() => vi.unstubAllGlobals())

describe('fetchCategories', () => {
  it('drops categories whose shop page lists nothing (noindex there)', async () => {
    const cat = (slug: string, extra: object = {}) => ({
      id: slug, name: slug, slug, description: null, icon: null, active: true, sortOrder: 0, ...extra,
    })
    const body = [
      cat('k-pop', { listed: true }),
      cat('anime', { listed: false }),
      cat('musica'), // older API without the field: kept
      cat('checkup-qa', { listed: true }),
      cat('velha', { active: false, listed: true }),
    ]
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })))
    expect((await fetchCategories()).map((c) => c.slug)).toEqual(['k-pop', 'musica'])
  })
})
