/** Rodapé de todas as páginas: marca, links, contato e redes. Contatos e redes ficam em lib/contato.ts. */
import { Link } from 'react-router-dom';
import { ArrowUpRight, Mail, MessageCircle } from 'lucide-react';
import { CONTATO } from '../../lib/contato';
import { LEGAL } from '../../lib/legal';
import { NF } from '../../lib/sobre';
import { PLATFORM } from '../../lib/nav';
import { SupportLink } from '../ui/SupportLink';

const CONTA: [string, string][] = [
  ['/conta/pedidos', 'Pedidos e pagamentos'],
  ['/conta/seguranca', 'Privacidade e segurança'],
  ['/conta/acessibilidade', 'Acessibilidade'],
];

export function Rodape() {
  const redes = CONTATO.redes.filter(([, url]) => url);
  // Quem responde pela NF: aparece assim que nome e CPF/CNPJ forem preenchidos em lib/legal.ts
  const responsavel = [LEGAL.RESPONSAVEL.nome, LEGAL.RESPONSAVEL.documento].filter(Boolean).join(', ');
  return (
    <footer className="rodape tinta">
      <div className="rodape-grade">
        <div className="rodape-marca">
          <p className="rodape-logo">NeuraField</p>
          <p className="rodape-slogan">Atendimento, planilhas e posts com IA para pequenos negócios.</p>
          {redes.length > 0 && (
            <ul className="rodape-redes" aria-label="Redes sociais">
              {redes.map(([nome, url]) => (
                <li key={nome}><a href={url} target="_blank" rel="noopener noreferrer">{nome}<ArrowUpRight className="icon icon-sm" aria-hidden /></a></li>
              ))}
            </ul>
          )}
        </div>

        <nav className="rodape-col" aria-label="Plataforma">
          <h2>Plataforma</h2>
          <ul>{PLATFORM.map((i) => <li key={i.to}><Link to={i.to}>{i.label}</Link></li>)}</ul>
        </nav>

        <nav className="rodape-col" aria-label="Sua conta">
          <h2>Sua conta</h2>
          <ul>{CONTA.map(([to, nome]) => <li key={to}><Link to={to}>{nome}</Link></li>)}</ul>
        </nav>

        <div className="rodape-col">
          <h2>Contato</h2>
          <ul>
            {CONTATO.email && <li><a href={`mailto:${CONTATO.email}`}><Mail className="icon icon-sm" aria-hidden />{CONTATO.email}</a></li>}
            {CONTATO.whatsapp && (
              <li><a href={`https://wa.me/${CONTATO.whatsapp}`} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="icon icon-sm" aria-hidden />WhatsApp</a></li>
            )}
            <li><SupportLink>Fale com a gente</SupportLink></li>
            <li><Link to="/sobre">Sobre a NF</Link></li>
          </ul>
        </div>
      </div>

      <div className="rodape-base">
        <span>© {new Date().getFullYear()} NeuraField. {responsavel ? `${responsavel}.` : 'Todos os direitos reservados.'}</span>
        <span className="rodape-legal"><Link to="/termos">Termos de Uso</Link><Link to="/privacidade">Política de Privacidade</Link></span>
        <span>{NF.assinatura.replace('NeuraField — ', '')}</span>
      </div>
    </footer>
  );
}
