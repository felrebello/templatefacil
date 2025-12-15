import { NextRequest, NextResponse } from 'next/server';

/**
 * API Route para fazer proxy de PDFs do Firebase Storage
 * Isso evita problemas de CORS ao carregar PDFs no cliente
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const url = searchParams.get('url');

    if (!url) {
      return NextResponse.json(
        { error: 'URL do PDF não fornecida' },
        { status: 400 }
      );
    }

    // Valida que a URL é do Firebase Storage
    if (!url.includes('firebasestorage.googleapis.com')) {
      return NextResponse.json(
        { error: 'URL inválida' },
        { status: 400 }
      );
    }

    // Faz o fetch do PDF
    const response = await fetch(url);

    if (!response.ok) {
      return NextResponse.json(
        { error: 'Falha ao baixar PDF' },
        { status: response.status }
      );
    }

    // Retorna o PDF como stream
    const pdfBuffer = await response.arrayBuffer();

    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': pdfBuffer.byteLength.toString(),
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch (error) {
    console.error('Erro ao fazer proxy do PDF:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}
