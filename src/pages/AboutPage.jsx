import React from "react";
import { Link } from "react-router-dom";
import SiteShell from "@/components/marketing/SiteShell";
import { ArrowRight, Building2, WifiOff, Database, Headphones, ShieldCheck } from "lucide-react";

export default function AboutPage() {
  return (
    <SiteShell>
      <section className="bg-gradient-to-b from-emerald-950 via-[#043927] to-[#064e3b] py-16 text-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-extrabold text-emerald-300">
            <Building2 className="h-3.5 w-3.5" />
            <span>Sobre o PedeMuleke</span>
          </span>
          <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
            Nascido da rotina real do balcão para dar controle e liberdade a quem empreende
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-emerald-100/90 sm:text-lg">
            O PedeMuleke foi criado vivendo de perto a correria de bares, cozinhas e entregas em horário de pico. Nossa missão é entregar a velocidade que a equipe precisa na linha de frente com o controle financeiro e de caixa que o dono exige.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-3xl border border-slate-200 shadow-xl">
              <img
                src="/imgs/lp-kitchen-team.jpg"
                alt="Equipe de restaurante trabalhando com o PedeMuleke"
                className="h-[340px] w-full object-cover"
              />
            </div>
          </div>
          <div className="space-y-5 lg:col-span-6">
            <h2 className="text-2xl font-black text-slate-950 sm:text-3xl">
              Tecnologia prática, sem engessar a operação
            </h2>
            <p className="text-base leading-relaxed text-slate-600">
              Sistemas tradicionais costumam ser lentos e cheios de telas complicadas para quem está atendendo dezenas de mesas ao mesmo tempo. No PedeMuleke, cada botão foi pensado para reduzir cliques no balcão, evitar erro na cozinha e impedir furos no fechamento de turno.
            </p>
            <div className="grid grid-cols-2 gap-4 pt-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="text-base font-black text-emerald-800">Sem fidelidade</div>
                <div className="mt-1 text-xs text-slate-600">Você fica porque o sistema entrega resultado.</div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="text-base font-black text-emerald-800">Evolução contínua</div>
                <div className="mt-1 text-xs text-slate-600">Atualizações constantes na nuvem sem custo extra.</div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-16 grid gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <WifiOff className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-black text-slate-950">Estabilidade Offline-First</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Se a internet cair no expediente, PDV e Mesas seguem registrando pedidos na fila local e sincronizam ao reconectar.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Database className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-black text-slate-950">Segurança, Isolamento &amp; LGPD</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Dados isolados por estabelecimento, permissões granulares por usuário, backups em nuvem e adequação à LGPD.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
              <Headphones className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-black text-slate-950">Implantação Acompanhada</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Apoio próximo para configurar cardápio, setores de impressão térmica e treinar sua equipe sem dor de cabeça.
            </p>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-center justify-between gap-6 rounded-3xl bg-gradient-to-r from-emerald-900 to-teal-800 p-8 text-white sm:flex-row">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-1 h-7 w-7 shrink-0 text-emerald-300" />
            <div>
              <h3 className="text-xl font-black">Quer testar na sua operação?</h3>
              <p className="mt-1 text-sm text-emerald-100">
                Pede aí, muleke — crie sua conta em 1 minuto e aproveite 7 dias grátis.
              </p>
            </div>
          </div>
          <Link
            to="/login?signup=1"
            className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-black text-emerald-950 shadow-md"
          >
            <span>Testar 7 Dias Grátis</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </SiteShell>
  );
}
