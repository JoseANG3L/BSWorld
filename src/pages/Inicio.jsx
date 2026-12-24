import React from 'react';
import { Link } from 'react-router-dom';
import { Flame, ArrowRight } from 'lucide-react';
import { clsx } from 'clsx';
import Banner from '../components/Banner.jsx';
import Card from '../components/Card.jsx';
import { CardGridSkeleton } from '../components/CardSkeleton';
import { catalogCardGrid } from '../components/cardLayout';
import { useCatalogLayout } from '../hooks/useCatalogPageSize';
import { useCatalogPages } from '../hooks/useCatalogPages';

const newestFirst = {};
const Inicio = () => {
  const { pageSize, placeholderCount: gridLimit } = useCatalogLayout(10);
  const { items: novedades, loading, error: failed, placeholderCount: total, restored } = useCatalogPages(newestFirst, 'home', pageSize, { keepPreviousData: true });
  const placeholderCount = Math.min(gridLimit, total ?? gridLimit);

  return (
    <div data-home-count-pending={loading} className={clsx('flex flex-col shadow-sm', !restored && 'animate-fade-in-up')} style={{ animationDuration: '200ms' }}>

      {/* BANNER PRINCIPAL */}
      <Banner />

      <div className="flex flex-col px-2 md:px-4 py-5 md:py-7">

        {/* --- SECCIÓN: ÚLTIMOS MODS --- */}
        <div className="flex flex-col">
          <div className="flex justify-between items-center mb-3.5 md:mb-5">
            <div className="text-xl font-extrabold text-gray-800 dark:text-white flex items-center gap-2 tracking-tight">
              <Flame size={20} className="text-red-600 dark:text-red-500" /> Últimos Mods
            </div>

            <Link to="/mods?sort=recientes" aria-label="Ver todos los mods"
              className="px-3 py-1.5 flex items-center gap-1.5 border border-gray-300 dark:border-transparent rounded-lg bg-gray-50 hover:bg-gray-200 dark:bg-[#2b2b2b] dark:hover:bg-[#242424] text-gray-800 dark:text-white transition-all shadow-sm active:scale-95"
            >
              <span className="md:block hidden pl-1 text-sm font-semibold">Ver todos</span>
              <ArrowRight size={16} strokeWidth={3} />
            </Link>
          </div>

          {/* Grid de cards */}
          {loading ? <CardGridSkeleton className={catalogCardGrid} count={placeholderCount} /> : failed ? (
            <p role="alert" className="py-8 text-center">No se pudieron cargar los mods. <Link className="underline" to="/mods">Abrir el catálogo</Link></p>
          ) : (
            <div className={catalogCardGrid}>
              {novedades.map((item, i) => (
                <Card key={item.id} {...item} priority={i === 0} />
              ))}
            </div>
          )}
        </div>

      </div>

    </div>
  );
};

export default Inicio;
