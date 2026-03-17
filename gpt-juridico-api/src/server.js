const express = require("express");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  console.error("Defina a variavel de ambiente API_KEY antes de iniciar a API.");
  process.exit(1);
}

app.use(express.json({ limit: "2mb" }));

const materiais = [
  {
    id: "mat-001",
    titulo: "Controle de constitucionalidade: apontamentos iniciais",
    colecao: "doutrina",
    disciplina: "Direito Constitucional",
    banca: "FGV",
    resumo:
      "Noções introdutorias sobre supremacia da Constituicao, parametros de controle e classificacoes basicas.",
    conteudo:
      "A supremacia da Constituicao constitui o fundamento do controle de constitucionalidade. O exame de compatibilidade entre normas infraconstitucionais e o texto constitucional pode ocorrer por diferentes vias, conforme o orgao competente, o momento do controle e os efeitos produzidos. Em termos classificatorios, costuma-se distinguir controle preventivo e repressivo, bem como controle difuso e concentrado.",
    fonte: "Acervo interno",
    metadados: {
      tema: "controle de constitucionalidade",
      nivel: "intermediario"
    }
  },
  {
    id: "mat-002",
    titulo: "Transcricao de aula sobre poderes administrativos",
    colecao: "aulas",
    disciplina: "Direito Administrativo",
    banca: "Cebraspe",
    resumo:
      "Material oralizado com foco em poder vinculado, discricionario, disciplinar, regulamentar e de policia.",
    conteudo:
      "Quando se fala em poderes administrativos, nao se esta tratando de faculdades livres da Administracao, mas de instrumentos juridicos conferidos para o atendimento do interesse publico. O poder vinculado se manifesta quando a lei estabelece de modo objetivo os elementos do ato. O poder discricionario, por sua vez, abre margem de apreciacao administrativa quanto a conveniencia e a oportunidade, dentro dos limites legais. O poder disciplinar relaciona-se a apuracao de infracoes e aplicacao de sancoes no ambito administrativo. O poder regulamentar permite a expedicao de atos normativos para a fiel execucao da lei. O poder de policia envolve restricoes e condicionamentos ao exercicio de direitos em beneficio da coletividade.",
    fonte: "Acervo interno",
    metadados: {
      tema: "poderes administrativos",
      nivel: "basico"
    }
  },
  {
    id: "mat-003",
    titulo: "Resumo incompleto sobre competencia tributaria",
    colecao: "resumos",
    disciplina: "Direito Tributario",
    banca: "FCC",
    resumo:
      "Anotacoes fragmentadas sobre reparticao constitucional de competencias tributarias.",
    conteudo:
      "A competencia tributaria decorre diretamente da Constituicao e representa aptidao para instituir tributos. Trata-se de competencia indelegavel, sem prejuizo da atribuicao das funcoes de arrecadar ou fiscalizar. As pessoas politicas recebem campos materiais de tributacao delimitados constitucionalmente. O material de origem apresenta interrupcoes e nao desenvolve, de forma integral, as especies tributarias e os limites ao exercicio da competencia.",
    fonte: "Acervo interno",
    metadados: {
      tema: "competencia tributaria",
      nivel: "intermediario"
    }
  }
];

const apostilas = [];

function normalize(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function requireApiKey(req, res, next) {
  const receivedKey = req.header("X-API-Key");

  if (receivedKey !== API_KEY) {
    return res.status(401).json({ erro: "Nao autorizado" });
  }

  next();
}

function scoreMaterial(material, filters) {
  let score = 0;
  const haystack = normalize(
    [
      material.titulo,
      material.resumo,
      material.disciplina,
      material.colecao,
      material.banca,
      material.conteudo,
      material.metadados.tema
    ].join(" ")
  );

  if (normalize(filters.q) && haystack.includes(normalize(filters.q))) {
    score += 10;
  }

  if (
    normalize(filters.disciplina) &&
    normalize(material.disciplina).includes(normalize(filters.disciplina))
  ) {
    score += 4;
  }

  if (
    normalize(filters.colecao) &&
    normalize(material.colecao).includes(normalize(filters.colecao))
  ) {
    score += 3;
  }

  if (
    normalize(filters.banca) &&
    normalize(material.banca).includes(normalize(filters.banca))
  ) {
    score += 2;
  }

  return score;
}

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use(requireApiKey);

app.get("/materiais/busca", (req, res) => {
  const { q = "", colecao = "", disciplina = "", banca = "" } = req.query;
  const limite = Math.min(Math.max(Number(req.query.limite) || 10, 1), 50);

  if (!String(q).trim()) {
    return res.status(400).json({ erro: "O parametro q e obrigatorio" });
  }

  const resultados = materiais
    .map((material) => ({
      ...material,
      relevancia: scoreMaterial(material, { q, colecao, disciplina, banca })
    }))
    .filter((material) => material.relevancia > 0)
    .sort((a, b) => b.relevancia - a.relevancia)
    .slice(0, limite)
    .map(({ conteudo, banca: _banca, fonte, metadados, ...material }) => material);

  res.json({ resultados });
});

app.get("/materiais/:id", (req, res) => {
  const material = materiais.find((item) => item.id === req.params.id);

  if (!material) {
    return res.status(404).json({ erro: "Material nao encontrado" });
  }

  res.json(material);
});

app.post("/apostilas", (req, res) => {
  const { titulo, conteudo, origem_material_id, disciplina, tags } = req.body || {};

  if (!String(titulo || "").trim() || !String(conteudo || "").trim()) {
    return res
      .status(400)
      .json({ erro: "Os campos titulo e conteudo sao obrigatorios" });
  }

  const id = `apo-${String(apostilas.length + 1).padStart(3, "0")}`;
  const registro = {
    id,
    titulo: String(titulo).trim(),
    conteudo: String(conteudo).trim(),
    origem_material_id: origem_material_id || null,
    disciplina: disciplina || null,
    tags: Array.isArray(tags) ? tags : [],
    criado_em: new Date().toISOString()
  };

  apostilas.push(registro);

  res.status(201).json({
    id,
    status: "salva",
    url: `http://localhost:${PORT}/apostilas/${id}`
  });
});

app.get("/apostilas/:id", (req, res) => {
  const apostila = apostilas.find((item) => item.id === req.params.id);

  if (!apostila) {
    return res.status(404).json({ erro: "Apostila nao encontrada" });
  }

  res.json(apostila);
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`API do GPT juridico escutando na porta ${PORT}`);
  console.log("X-API-Key configurada via variavel de ambiente.");
});
