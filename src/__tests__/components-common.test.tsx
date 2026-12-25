import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ErrorBanner } from '../components/common/ErrorBanner'
import { ExternalLink } from '../components/common/ExternalLink'
import { PermitSection } from '../components/helipad/PermitSection'

// ─── ErrorBanner ─────────────────────────────────────────────────────────────

describe('ErrorBanner', () => {
  it('renderiza a mensagem de erro', () => {
    render(<ErrorBanner message="Falha ao conectar com o servidor" />)
    expect(screen.getByText('Falha ao conectar com o servidor')).toBeInTheDocument()
  })

  it('renderiza o botão "Tentar agora" quando onRetry é fornecido', () => {
    render(<ErrorBanner message="Erro" onRetry={vi.fn()} />)
    expect(screen.getByText('Tentar agora')).toBeInTheDocument()
  })

  it('não renderiza o botão quando onRetry não é fornecido', () => {
    render(<ErrorBanner message="Erro" />)
    expect(screen.queryByText('Tentar agora')).not.toBeInTheDocument()
  })

  it('chama onRetry ao clicar no botão', () => {
    const onRetry = vi.fn()
    render(<ErrorBanner message="Erro" onRetry={onRetry} />)
    fireEvent.click(screen.getByText('Tentar agora'))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('contém ícone de aviso ⚠', () => {
    render(<ErrorBanner message="Erro" />)
    expect(screen.getByText('⚠')).toBeInTheDocument()
  })

  it('renderiza mensagem longa sem truncar', () => {
    const msg = 'Erro muito longo: ' + 'x'.repeat(100)
    render(<ErrorBanner message={msg} />)
    expect(screen.getByText(msg)).toBeInTheDocument()
  })
})

// ─── ExternalLink ─────────────────────────────────────────────────────────────

describe('ExternalLink', () => {
  it('renderiza o texto filho', () => {
    render(<ExternalLink href="https://example.com">Ver processo</ExternalLink>)
    expect(screen.getByText('Ver processo')).toBeInTheDocument()
  })

  it('abre em nova aba (target="_blank")', () => {
    render(<ExternalLink href="https://example.com">Link</ExternalLink>)
    expect(screen.getByRole('link')).toHaveAttribute('target', '_blank')
  })

  it('tem rel="noreferrer" para segurança', () => {
    render(<ExternalLink href="https://example.com">Link</ExternalLink>)
    expect(screen.getByRole('link')).toHaveAttribute('rel', 'noreferrer')
  })

  it('aponta para o href correto', () => {
    render(<ExternalLink href="https://sp.gov.br/processo/123">Link</ExternalLink>)
    expect(screen.getByRole('link')).toHaveAttribute('href', 'https://sp.gov.br/processo/123')
  })

  it('stopPropagation ao clicar — não propaga para elemento pai', () => {
    const parentHandler = vi.fn()
    render(
      <div onClick={parentHandler}>
        <ExternalLink href="https://example.com">Clique</ExternalLink>
      </div>,
    )
    fireEvent.click(screen.getByRole('link'))
    expect(parentHandler).not.toHaveBeenCalled()
  })

  it('renderiza nó filho complexo (ReactNode)', () => {
    render(
      <ExternalLink href="https://example.com">
        <span>
          Texto <strong>negrito</strong>
        </span>
      </ExternalLink>,
    )
    expect(screen.getByText('negrito')).toBeInTheDocument()
  })
})

// ─── PermitSection ───────────────────────────────────────────────────────────

describe('PermitSection', () => {
  it('renderiza o label', () => {
    render(<PermitSection label="CTLU" badge={<span>OK</span>} />)
    expect(screen.getByText('CTLU')).toBeInTheDocument()
  })

  it('renderiza o badge', () => {
    render(<PermitSection label="EIV" badge={<span>Deferido</span>} />)
    expect(screen.getByText('Deferido')).toBeInTheDocument()
  })

  it('renderiza children quando fornecidos', () => {
    render(
      <PermitSection label="EIV" badge={<span />}>
        <p>Ciclos: 10</p>
      </PermitSection>,
    )
    expect(screen.getByText('Ciclos: 10')).toBeInTheDocument()
  })

  it('renderiza sem children sem erro', () => {
    expect(() => render(<PermitSection label="CTLU" badge={<span />} />)).not.toThrow()
  })

  it('label usa letras maiúsculas (uppercase via CSS é visual, label no DOM está igual)', () => {
    render(<PermitSection label="ctlu" badge={<span />} />)
    // O label é renderizado como passado; uppercase é CSS
    expect(screen.getByText('ctlu')).toBeInTheDocument()
  })
})
