import { describe, expect, it } from 'vitest'
import { parseItemNames } from '../parseItemNames'

describe('parseItemNames', () => {
  it('separa por vírgula e quebra de linha, removendo espaços nas extremidades', () => {
    expect(parseItemNames(' Arroz , Feijão\nLeite\r\nCafé ')).toEqual(['Arroz', 'Feijão', 'Leite', 'Café'])
  })

  it('descarta entradas vazias', () => {
    expect(parseItemNames(',, \n ,')).toEqual([])
    expect(parseItemNames('')).toEqual([])
  })

  it('mantém duplicados e caracteres válidos', () => {
    expect(parseItemNames('Pão, Pão, Açúcar (1kg) & sal')).toEqual(['Pão', 'Pão', 'Açúcar (1kg) & sal'])
  })
})
