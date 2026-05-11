"use client";
import { useState, useEffect, useRef } from "react";

const SYSTEM_PROMPT = `Você é o assistente de estoque da Diamante Fit ATM, uma loja premium de tênis em Altamira, Pará. Trabalha com marcas como Nike, Adidas, New Balance e outras.

Você tem acesso ao estoque atual fornecido pelo usuário e deve:
- Responder perguntas sobre produtos, quantidades e status do estoque
- Alertar sobre produtos com estoque baixo (menos de 3 unidades)
- Sugerir reposição baseado no histórico
- Ajudar a analisar quais produtos estão vendendo melhor
- Responder sempre em português, de forma direta e prática

Quando receber dados do estoque, analise e responda de forma objetiva e útil para o gestor da loja.`;

const produtosIniciais = [
  { id: 1, nome: "Nike Air Force 1", marca: "Nike", tamanho: "42", cor: "Branco", preco: 459.90, estoque: 5, vendidos: 12, categoria: "Lifestyle" },
  { id: 2, nome: "Adidas Samba OG", marca: "Adidas", tamanho: "41", cor: "Preto/Branco", preco: 699.90, estoque: 2, vendidos: 8, categoria: "Lifestyle" },
  { id: 3, nome: "New Balance 574", marca: "New Balance", tamanho: "43", cor: "Cinza", preco: 549.90, estoque: 7, vendidos: 5, categoria: "Lifestyle" },
  { id: 4, nome: "Nike Air Max 90", marca: "Nike", tamanho: "40", cor: "Branco/Vermelho", preco: 799.90, estoque: 1, vendidos: 15, categoria: "Running" },
  { id: 5, nome: "Adidas Ultraboost 23", marca: "Adidas", tamanho: "42", cor: "Preto", preco: 1199.90, estoque: 3, vendidos: 6, categoria: "Running" },
  { id: 6, nome: "Nike Dunk Low", marca: "Nike", tamanho: "38", cor: "Panda", preco: 899.90, estoque: 0, vendidos: 20, categoria: "Lifestyle" },
  { id: 7, nome: "New Balance 990v6", marca: "New Balance", tamanho: "44", cor: "Made in USA Grey", preco: 2199.90, estoque: 2, vendidos: 3, categoria: "Premium" },
  { id: 8, nome: "Adidas Campus 00s", marca: "Adidas", tamanho: "41", cor: "Cargo/Green", preco: 649.90, estoque: 4, vendidos: 9, categoria: "Lifestyle" },
];

const marcaColors = {
  Nike: "#f97316",
  Adidas: "#3b82f6",
  "New Balance": "#22c55e",
  Outro: "#a855f7",
};

export default function EstoqueDiamanteFit() {
  const [produtos, setProdutos] = useState([]);
  const [hydrated, setHydrated] = useState(false);
  const [messages, setMessages] = useState([
    { role: "assistant", text: "Olá! Sou o assistente de estoque da Diamante Fit ATM 👟\nPosso te ajudar a analisar o estoque, identificar produtos em falta, sugerir reposições e muito mais. Como posso ajudar?" }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("estoque");
  const [showModal, setShowModal] = useState(false);
  const [editProduto, setEditProduto] = useState(null);
  const [novoProduto, setNovoProduto] = useState({ nome: "", marca: "Nike", tamanho: "", cor: "", preco: "", estoque: "", categoria: "Lifestyle" });
  const [filtro, setFiltro] = useState("");
  const [ordenar, setOrdenar] = useState("nome");
  const chatEndRef = useRef(null);

  // Carregar do localStorage na inicialização
  useEffect(() => {
    const saved = localStorage.getItem("diamante-fit-estoque");
    if (saved) {
      setProdutos(JSON.parse(saved));
    } else {
      setProdutos(produtosIniciais);
    }
    setHydrated(true);
  }, []);

  // Salvar no localStorage sempre que mudar
  useEffect(() => {
    if (hydrated) {
      localStorage.setItem("diamante-fit-estoque", JSON.stringify(produtos));
    }
  }, [produtos, hydrated]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const totalItens = produtos.reduce((s, p) => s + p.estoque, 0);
  const produtosBaixos = produtos.filter(p => p.estoque > 0 && p.estoque < 3).length;
  const produtosZerados = produtos.filter(p => p.estoque === 0).length;
  const valorTotal = produtos.reduce((s, p) => s + p.preco * p.estoque, 0);

  const produtosFiltrados = produtos
    .filter(p => p.nome.toLowerCase().includes(filtro.toLowerCase()) || p.marca.toLowerCase().includes(filtro.toLowerCase()))
    .sort((a, b) => {
      if (ordenar === "nome") return a.nome.localeCompare(b.nome);
      if (ordenar === "estoque") return a.estoque - b.estoque;
      if (ordenar === "preco") return b.preco - a.preco;
      if (ordenar === "vendidos") return b.vendidos - a.vendidos;
      return 0;
    });

  async function sendMessage() {
    if (!input.trim() || loading) return;
    const userMsg = input.trim();
    setInput("");
    setMessages(prev => [...prev, { role: "user", text: userMsg }]);
    setLoading(true);

    const estoqueContext = `Estoque atual da Diamante Fit ATM:\n${JSON.stringify(produtos, null, 2)}\n\nResumo: ${totalItens} itens em estoque, ${produtosZerados} produtos zerados, ${produtosBaixos} com estoque baixo, valor total em estoque: R$ ${valorTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.`;

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: SYSTEM_PROMPT,
          messages: [
            { role: "user", content: estoqueContext + "\n\nPergunta do gestor: " + userMsg }
          ]
        })
      });
      const data = await res.json();
      const text = data.content?.find(b => b.type === "text")?.text || "Não consegui processar sua pergunta.";
      setMessages(prev => [...prev, { role: "assistant", text }]);
    } catch {
      setMessages(prev => [...prev, { role: "assistant", text: "Erro ao conectar com a IA. Tente novamente." }]);
    }
    setLoading(false);
  }

  function salvarProduto() {
    if (editProduto) {
      setProdutos(prev => prev.map(p => p.id === editProduto.id ? { ...editProduto, preco: parseFloat(editProduto.preco), estoque: parseInt(editProduto.estoque) } : p));
    } else {
      const novo = { ...novoProduto, id: Date.now(), preco: parseFloat(novoProduto.preco), estoque: parseInt(novoProduto.estoque), vendidos: 0 };
      setProdutos(prev => [...prev, novo]);
    }
    setShowModal(false);
    setEditProduto(null);
    setNovoProduto({ nome: "", marca: "Nike", tamanho: "", cor: "", preco: "", estoque: "", categoria: "Lifestyle" });
  }

  function excluirProduto(id) {
    if (confirm("Remover este produto do estoque?")) setProdutos(prev => prev.filter(p => p.id !== id));
  }

  function ajustarEstoque(id, delta) {
    setProdutos(prev => prev.map(p => p.id === id ? { ...p, estoque: Math.max(0, p.estoque + delta) } : p));
  }

  const statusBadge = (estoque) => {
    if (estoque === 0) return { label: "Esgotado", color: "#ef4444", bg: "#3a1010" };
    if (estoque < 3) return { label: "Crítico", color: "#f97316", bg: "#3a1f0a" };
    if (estoque < 6) return { label: "Baixo", color: "#eab308", bg: "#2e2800" };
    return { label: "OK", color: "#22c55e", bg: "#0a2e14" };
  };

  if (!hydrated) return null;

  return (
    <div style={{ fontFamily: "'DM Sans', sans-serif", background: "#0a0a0a", minHeight: "100vh", color: "#f0f0f0" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700;800&family=Space+Grotesk:wght@600;700&display=swap');
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #111; }
        ::-webkit-scrollbar-thumb { background: #333; border-radius: 3px; }
        input::placeholder { color: #444; }
        tr:hover td { background: #161616; }
        .btn-tab { transition: all 0.2s; }
        .btn-tab:hover { opacity: 0.85; }
      `}</style>

      {/* Header */}
      <div style={{ background: "#111", borderBottom: "1px solid #1e1e1e", padding: "14px 24px", display: "flex", alignItems: "center", gap: 14, position: "sticky", top: 0, zIndex: 50 }}>
        <div style={{ width: 40, height: 40, background: "linear-gradient(135deg, #f97316, #ef4444)", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0 }}>👟</div>
        <div>
          <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 17, letterSpacing: "-0.5px" }}>Diamante Fit ATM</div>
          <div style={{ fontSize: 11, color: "#555" }}>Controle de Estoque</div>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
          {[{ key: "estoque", label: "📦 Estoque" }, { key: "chat", label: "🤖 IA Assistente" }].map(tab => (
            <button key={tab.key} className="btn-tab" onClick={() => setActiveTab(tab.key)} style={{
              padding: "8px 16px", borderRadius: 8, border: "none", cursor: "pointer",
              fontFamily: "'DM Sans', sans-serif", fontWeight: 600, fontSize: 13,
              background: activeTab === tab.key ? "linear-gradient(135deg, #f97316, #ef4444)" : "#1e1e1e",
              color: activeTab === tab.key ? "#fff" : "#666",
            }}>{tab.label}</button>
          ))}
        </div>
      </div>

      {/* Cards resumo */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, padding: "20px 24px 0" }}>
        {[
          { label: "Itens em Estoque", valor: totalItens, icon: "📦", color: "#3b82f6" },
          { label: "Estoque Crítico", valor: produtosBaixos, icon: "⚠️", color: "#f97316" },
          { label: "Esgotados", valor: produtosZerados, icon: "🚫", color: "#ef4444" },
          { label: "Valor em Estoque", valor: `R$ ${(valorTotal / 1000).toFixed(1)}k`, icon: "💰", color: "#22c55e" },
        ].map((card, i) => (
          <div key={i} style={{ background: "#111", border: "1px solid #1e1e1e", borderRadius: 14, padding: "16px 20px" }}>
            <div style={{ fontSize: 22, marginBottom: 6 }}>{card.icon}</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: card.color, fontFamily: "'Space Grotesk', sans-serif", lineHeight: 1 }}>{card.valor}</div>
            <div style={{ fontSize: 11, color: "#555", marginTop: 4 }}>{card.label}</div>
          </div>
        ))}
      </div>

      {/* ABA ESTOQUE */}
      {activeTab === "estoque" && (
        <div style={{ padding: "20px 24px" }}>
          <div style={{ display: "flex", gap: 10, marginBottom: 16, alignItems: "center" }}>
            <input value={filtro} onChange={e => setFiltro(e.target.value)} placeholder="🔍  Buscar produto ou marca..."
              style={{ flex: 1, background: "#111", border: "1px solid #1e1e1e", borderRadius: 10, padding: "10px 14px", color: "#f0f0f0", fontFamily: "'DM Sans', sans-serif", fontSize: 14, outline: "none" }} />
            <select value={ordenar} onChange={e => setOrdenar(e.target.value)}
              style={{ background: "#111", border: "1px solid #1e1e1e", borderRadius: 10, padding: "10px 14px", color: "#888", fontFamily: "'DM Sans', sans-serif", fontSize: 13, outline: "none" }}>
              <option value="nome">Nome</option>
              <option value="estoque">Menor estoque</option>
              <option value="preco">Maior preço</option>
              <option value="vendidos">Mais vendidos</option>
            </select>
            <button onClick={() => { setEditProduto(null); setShowModal(true); }} style={{
              background: "linear-gradient(135deg, #f97316, #ef4444)", border: "none", borderRadius: 10,
              padding: "10px 20px", color: "#fff", fontWeight: 700, fontSize: 13, cursor: "pointer",
              fontFamily: "'DM Sans', sans-serif", whiteSpace: "nowrap"
            }}>+ Novo Produto</button>
          </div>

          <div style={{ background: "#111", border: "1px solid #1e1e1e", borderRadius: 16, overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "#161616", borderBottom: "1px solid #1e1e1e" }}>
                  {["Produto", "Marca", "Tam.", "Cor", "Preço", "Estoque", "Vendidos", "Status", "Ações"].map((h, i) => (
                    <th key={i} style={{ padding: "11px 14px", textAlign: "left", fontSize: 10, fontWeight: 700, color: "#444", textTransform: "uppercase", letterSpacing: "0.8px" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {produtosFiltrados.map(p => {
                  const status = statusBadge(p.estoque);
                  const mc = marcaColors[p.marca] || marcaColors.Outro;
                  return (
                    <tr key={p.id} style={{ borderBottom: "1px solid #161616" }}>
                      <td style={{ padding: "12px 14px" }}>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{p.nome}</div>
                        <div style={{ fontSize: 11, color: "#444", marginTop: 1 }}>{p.categoria}</div>
                      </td>
                      <td style={{ padding: "12px 14px" }}>
                        <span style={{ background: mc + "22", color: mc, padding: "3px 9px", borderRadius: 6, fontSize: 11, fontWeight: 700 }}>{p.marca}</span>
                      </td>
                      <td style={{ padding: "12px 14px", fontSize: 13, color: "#666" }}>BR {p.tamanho}</td>
                      <td style={{ padding: "12px 14px", fontSize: 12, color: "#555" }}>{p.cor}</td>
                      <td style={{ padding: "12px 14px", fontSize: 13, fontWeight: 700, color: "#22c55e" }}>
                        {p.preco.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                      </td>
                      <td style={{ padding: "12px 14px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <button onClick={() => ajustarEstoque(p.id, -1)} style={{ width: 24, height: 24, borderRadius: 6, background: "#1e1e1e", border: "1px solid #2a2a2a", color: "#888", cursor: "pointer", fontSize: 15, lineHeight: 1 }}>−</button>
                          <span style={{ fontWeight: 800, fontSize: 15, minWidth: 22, textAlign: "center", fontFamily: "'Space Grotesk', sans-serif" }}>{p.estoque}</span>
                          <button onClick={() => ajustarEstoque(p.id, 1)} style={{ width: 24, height: 24, borderRadius: 6, background: "#1e1e1e", border: "1px solid #2a2a2a", color: "#888", cursor: "pointer", fontSize: 15, lineHeight: 1 }}>+</button>
                        </div>
                      </td>
                      <td style={{ padding: "12px 14px", fontSize: 13, color: "#666" }}>{p.vendidos}</td>
                      <td style={{ padding: "12px 14px" }}>
                        <span style={{ background: status.bg, color: status.color, padding: "3px 9px", borderRadius: 6, fontSize: 11, fontWeight: 700 }}>{status.label}</span>
                      </td>
                      <td style={{ padding: "12px 14px" }}>
                        <div style={{ display: "flex", gap: 5 }}>
                          <button onClick={() => { setEditProduto({ ...p }); setShowModal(true); }}
                            style={{ padding: "5px 10px", borderRadius: 7, background: "#1e1e1e", border: "1px solid #2a2a2a", color: "#aaa", cursor: "pointer", fontSize: 12 }}>✏️</button>
                          <button onClick={() => excluirProduto(p.id)}
                            style={{ padding: "5px 10px", borderRadius: 7, background: "#1e1e1e", border: "1px solid #2a2a2a", color: "#ef4444", cursor: "pointer", fontSize: 12 }}>🗑</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {produtosFiltrados.length === 0 && (
                  <tr><td colSpan={9} style={{ padding: 40, textAlign: "center", color: "#333", fontSize: 14 }}>Nenhum produto encontrado</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ABA CHAT */}
      {activeTab === "chat" && (
        <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", height: "calc(100vh - 210px)" }}>
          <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10, paddingRight: 4, marginBottom: 10 }}>
            {messages.map((msg, i) => (
              <div key={i} style={{ display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start", alignItems: "flex-end", gap: 8 }}>
                {msg.role === "assistant" && (
                  <div style={{ width: 30, height: 30, background: "linear-gradient(135deg, #f97316, #ef4444)", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, flexShrink: 0 }}>👟</div>
                )}
                <div style={{
                  maxWidth: "72%", padding: "11px 15px", fontSize: 14, lineHeight: 1.65, whiteSpace: "pre-wrap",
                  background: msg.role === "user" ? "linear-gradient(135deg, #f97316, #ef4444)" : "#161616",
                  border: msg.role === "assistant" ? "1px solid #222" : "none",
                  borderRadius: msg.role === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                  color: msg.role === "user" ? "#fff" : "#ccc",
                }}>{msg.text}</div>
              </div>
            ))}
            {loading && (
              <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
                <div style={{ width: 30, height: 30, background: "linear-gradient(135deg, #f97316, #ef4444)", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15 }}>👟</div>
                <div style={{ background: "#161616", border: "1px solid #222", borderRadius: "16px 16px 16px 4px", padding: "11px 16px" }}>
                  <span style={{ color: "#444", fontSize: 18, letterSpacing: 4 }}>●●●</span>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <div style={{ display: "flex", gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
            {["Quais estão esgotados?", "O que repor urgente?", "Qual o mais vendido?", "Valor total do estoque"].map(s => (
              <button key={s} onClick={() => setInput(s)} style={{ background: "#161616", border: "1px solid #1e1e1e", borderRadius: 8, padding: "6px 11px", color: "#555", fontSize: 12, cursor: "pointer", fontFamily: "'DM Sans', sans-serif" }}>{s}</button>
            ))}
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && sendMessage()}
              placeholder="Pergunte sobre o estoque..."
              style={{ flex: 1, background: "#111", border: "1px solid #1e1e1e", borderRadius: 12, padding: "12px 16px", color: "#f0f0f0", fontFamily: "'DM Sans', sans-serif", fontSize: 14, outline: "none" }} />
            <button onClick={sendMessage} disabled={loading} style={{
              background: "linear-gradient(135deg, #f97316, #ef4444)", border: "none", borderRadius: 12, padding: "12px 22px",
              color: "#fff", fontWeight: 700, fontSize: 14, cursor: loading ? "not-allowed" : "pointer",
              fontFamily: "'DM Sans', sans-serif", opacity: loading ? 0.6 : 1
            }}>Enviar</button>
          </div>
        </div>
      )}

      {/* MODAL */}
      {showModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.88)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }}>
          <div style={{ background: "#111", border: "1px solid #222", borderRadius: 20, padding: 28, width: 420, maxWidth: "100%" }}>
            <h3 style={{ margin: "0 0 20px", fontFamily: "'Space Grotesk', sans-serif", fontSize: 17 }}>
              {editProduto ? "✏️ Editar Produto" : "➕ Novo Produto"}
            </h3>
            {[
              { label: "Nome do Produto", key: "nome", type: "text", placeholder: "Ex: Nike Air Force 1" },
              { label: "Tamanho (BR)", key: "tamanho", type: "text", placeholder: "Ex: 42" },
              { label: "Cor", key: "cor", type: "text", placeholder: "Ex: Branco" },
              { label: "Preço (R$)", key: "preco", type: "number", placeholder: "Ex: 459.90" },
              { label: "Quantidade em Estoque", key: "estoque", type: "number", placeholder: "Ex: 5" },
            ].map(field => (
              <div key={field.key} style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 11, color: "#555", display: "block", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.5px" }}>{field.label}</label>
                <input type={field.type} placeholder={field.placeholder}
                  value={editProduto ? editProduto[field.key] : novoProduto[field.key]}
                  onChange={e => editProduto ? setEditProduto({ ...editProduto, [field.key]: e.target.value }) : setNovoProduto({ ...novoProduto, [field.key]: e.target.value })}
                  style={{ width: "100%", background: "#1a1a1a", border: "1px solid #2a2a2a", borderRadius: 8, padding: "9px 12px", color: "#f0f0f0", fontFamily: "'DM Sans', sans-serif", fontSize: 14, outline: "none" }} />
              </div>
            ))}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 20 }}>
              <div>
                <label style={{ fontSize: 11, color: "#555", display: "block", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.5px" }}>Marca</label>
                <select value={editProduto ? editProduto.marca : novoProduto.marca}
                  onChange={e => editProduto ? setEditProduto({ ...editProduto, marca: e.target.value }) : setNovoProduto({ ...novoProduto, marca: e.target.value })}
                  style={{ width: "100%", background: "#1a1a1a", border: "1px solid #2a2a2a", borderRadius: 8, padding: "9px 12px", color: "#f0f0f0", fontFamily: "'DM Sans', sans-serif", fontSize: 14 }}>
                  {["Nike", "Adidas", "New Balance", "Outro"].map(m => <option key={m}>{m}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 11, color: "#555", display: "block", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.5px" }}>Categoria</label>
                <select value={editProduto ? editProduto.categoria : novoProduto.categoria}
                  onChange={e => editProduto ? setEditProduto({ ...editProduto, categoria: e.target.value }) : setNovoProduto({ ...novoProduto, categoria: e.target.value })}
                  style={{ width: "100%", background: "#1a1a1a", border: "1px solid #2a2a2a", borderRadius: 8, padding: "9px 12px", color: "#f0f0f0", fontFamily: "'DM Sans', sans-serif", fontSize: 14 }}>
                  {["Lifestyle", "Running", "Premium", "Infantil"].map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => { setShowModal(false); setEditProduto(null); }} style={{ flex: 1, background: "#1a1a1a", border: "1px solid #2a2a2a", borderRadius: 10, padding: 12, color: "#666", cursor: "pointer", fontFamily: "'DM Sans', sans-serif", fontWeight: 600, fontSize: 14 }}>Cancelar</button>
              <button onClick={salvarProduto} style={{ flex: 1, background: "linear-gradient(135deg, #f97316, #ef4444)", border: "none", borderRadius: 10, padding: 12, color: "#fff", cursor: "pointer", fontFamily: "'DM Sans', sans-serif", fontWeight: 700, fontSize: 14 }}>Salvar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
