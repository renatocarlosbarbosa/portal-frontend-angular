import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { WarRoomService } from './war-room.service';
import { EdicaoSalvar, FiltrosWarRoom } from './war-room';
import { parametrosWarRoomTeste } from './war-room-testes.fixture';

describe('Contrato REST do War Room', () => {
  let http: HttpTestingController;
  let service: WarRoomService;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController); service = TestBed.inject(WarRoomService);
  });
  afterEach(() => http.verify());

  it('envia recortes repetidos sem perder lojas, anos ou classificações', () => {
    const filtros: FiltrosWarRoom = { corte: '2026-12-20', dias: 90, inicio: '2026-11-01', lojas: [107005, 101260],
      comparacoes: [2025, 2024], classificacoes: ['1:2:3', '1:2:4'], sku: 'SKU-1', criterioLojas: 'SSS', criterioMix: 'COMUM',
      visualizacao: 'GRUPO_LOJAS', ranking: 10, ordenacao: 'COBERTURA' };
    service.consultar(10, filtros).subscribe();
    const req = http.expectOne(requisicao => requisicao.url === '/api/war-room/edicoes/10/analise');
    expect(req.request.params.getAll('loja')).toEqual(['107005', '101260']);
    expect(req.request.params.getAll('comparacao')).toEqual(['2025', '2024']);
    expect(req.request.params.getAll('classificacao')).toEqual(['1:2:3', '1:2:4']);
    expect(req.request.params.get('inicio')).toBe('2026-11-01');
    expect(req.request.params.get('criterioLojas')).toBe('SSS');
    expect(req.request.params.get('sku')).toBe('SKU-1');
    expect(req.request.params.has('metrica')).toBe(false);
    req.flush({});
  });

  it('preserva seletores nulos, metas ausentes e versão na edição', () => {
    const edicao: EdicaoSalvar = { ano: 2026, d0: '2026-12-25', inicioComercial: '2026-11-01', fimComercial: '2026-12-25',
      diasAcompanhamento: 90, ativa: true, versao: 3, lojas: [107005], classificacoes: null, skus: null, produtos: null,
      metas: [{ sapLoja: 107005, faturamento: null, unidades: null, giro: 50 }], metasDiarias: [], parametros: parametrosWarRoomTeste };
    service.atualizarEdicao(10, edicao).subscribe();
    const req = http.expectOne('/api/war-room/edicoes/10');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(edicao);
    req.flush({});
  });

  it('consulta lojas autorizadas e pagina produtos candidatos no servidor', () => {
    service.listarLojas().subscribe(); http.expectOne('/api/lojas').flush([]);
    service.listarProdutos(10, { termo: 'Trufa', classificacoes: ['1:2:3'], pagina: 2, candidatos: true }).subscribe();
    const req = http.expectOne(requisicao => requisicao.url === '/api/war-room/edicoes/10/produtos');
    expect(req.request.params.get('pagina')).toBe('2'); expect(req.request.params.get('tamanho')).toBe('30');
    expect(req.request.params.get('candidatos')).toBe('true'); expect(req.request.params.get('termo')).toBe('Trufa');
    req.flush({ itens: [], total: 0, pagina: 2, tamanho: 30 });
  });
});
