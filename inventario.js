// inventario.js - Conectado con Supabase - VERSIÓN CON RANKING MEJORADO
// Configuración de Supabase
const SUPABASE_URL = 'https://drlrjtloiopzwhqwsgqi.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRybHJqdGxvaW9wendocXdzZ3FpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM0NTAwMzksImV4cCI6MjA2OTAyNjAzOX0.7f1255DDCGnNuxIOPCsXnH6RoF30l3SkLvv6f2YLXNA';

// Inicializar cliente de Supabase
const { createClient } = window.supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Variables globales para paginación
let herramientasCache = [];
let herramientasFiltradas = [];
let paginaActual = 1;
const elementosPorPagina = 20;

// Variables para ranking
let rankingCalculado = false;
let datosRanking = [];

// Variables para filtros
let filtroRankingActual = 'todos'; // todos, 1, 2, 3, 4, 5
let busquedaActual = '';

// Cargar inventario desde Supabase
async function cargarInventario() {
    try {
        const { data: herramientas, error } = await supabaseClient
            .from('herramientas')
            .select('*')
            .order('id', { ascending: true });

        if (error) {
            console.error('Error loading inventory:', error);
            alert('Error al cargar el inventario');
            return;
        }

        herramientasCache = herramientas || [];
        
        // Calcular ranking automáticamente con nuevos criterios
        await calcularRankingMejorado();
        
        // Aplicar filtros
        aplicarFiltros();
        
        mostrarInventario();
        actualizarPaginacion();
    } catch (error) {
        console.error('Unexpected error loading inventory:', error);
        alert('Error inesperado al cargar el inventario');
    }
}

// Función mejorada para calcular ranking con nuevos criterios
// Función mejorada para calcular ranking con criterios 50-50
async function calcularRankingMejorado() {
    try {
        console.log('Calculando ranking 50-50: Días de arriendo vs Mantenciones de emergencia...');

        // Obtener datos de arriendos
        const { data: arriendos, error: errorArriendos } = await supabaseClient
            .from('arriendos')
            .select(`
                *,
                historial_arriendos (
                    fecha,
                    tipo,
                    herramienta_serie,
                    valor_arriendo
                )
            `);

        // Obtener mantenciones POR EMERGENCIA únicamente
        const { data: mantencionesEmergencia, error: errorMantenciones } = await supabaseClient
            .from('historial_mantenciones')
            .select('herramienta_serie, tipo_mantenimiento, fecha_fin')
            .or('tipo_mantenimiento.eq.Correctiva,tipo_mantenimiento.ilike.%emergencia%,tipo_mantenimiento.ilike.%urgente%');

        // Calcular métricas para cada herramienta
        datosRanking = herramientasCache.map(herramienta => {
            const serie = herramienta.serie;
            
            // EXCLUIR DEL RANKING: Extraviadas y Fuera de Servicio
            if (herramienta.estado === 'Extraviada' || herramienta.estado === 'Fuera de Servicio') {
                return {
                    serie: serie,
                    score: 0,
                    ranking: null,
                    diasArrendados: 0,
                    mantencionesEmergencia: 0,
                    scoreDias: 0,
                    scoreMantencion: 0,
                    excluido: true,
                    motivoExclusion: herramienta.estado
                };
            }
            
            let diasArrendados = 0;
            let mantencionesEmergencia = 0;

            // Calcular días arrendados
            if (arriendos) {
                arriendos.forEach(arriendo => {
                    if (arriendo.herramienta_serie === serie) {
                        const fechaInicio = new Date(arriendo.fecha_inicio);
                        const fechaFin = arriendo.fecha_devolucion ? 
                            new Date(arriendo.fecha_devolucion) : new Date();
                        const dias = Math.floor((fechaFin - fechaInicio) / (1000 * 60 * 60 * 24));
                        diasArrendados += Math.max(0, dias);
                    }

                    // Revisar historial de cambios
                    if (arriendo.historial_arriendos) {
                        arriendo.historial_arriendos.forEach(historial => {
                            if (historial.herramienta_serie === serie) {
                                diasArrendados += 10; // Estimación para cambios
                            }
                        });
                    }
                });
            }

            // Contar mantenciones POR EMERGENCIA
            if (mantencionesEmergencia) {
                mantencionesEmergencia.forEach(mantencion => {
                    if (mantencion.herramienta_serie === serie) {
                        mantencionesEmergencia++;
                    }
                });
            }

            // NUEVO SISTEMA DE PUNTAJE 50-50
            let score = 0;
            
            // 50% POR DÍAS ARRENDADOS
            let scoreDias = 0;
            if (diasArrendados >= 60) {
                scoreDias = 50; // TOP - 60+ días
            } else if (diasArrendados >= 40) {
                scoreDias = 40; // Muy bueno - 40-59 días
            } else if (diasArrendados >= 30) {
                scoreDias = 30; // Bueno - 30-39 días
            } else if (diasArrendados >= 20) {
                scoreDias = 20; // Regular - 20-29 días
            } else if (diasArrendados >= 10) {
                scoreDias = 10; // Bajo - 10-19 días
            } else {
                scoreDias = 0; // Muy bajo - menos de 10 días
            }
            score += scoreDias;
            
            // 50% POR MANTENCIONES DE EMERGENCIA (menos es mejor)
            let scoreMantencion = 50; // Empieza con máximo puntaje
            if (mantencionesEmergencia === 0) {
                scoreMantencion = 50; // Perfecto - sin mantenciones de emergencia
            } else if (mantencionesEmergencia === 1) {
                scoreMantencion = 40; // Muy bueno - 1 mantención de emergencia
            } else if (mantencionesEmergencia === 2) {
                scoreMantencion = 30; // Bueno - 2 mantenciones de emergencia
            } else if (mantencionesEmergencia === 3) {
                scoreMantencion = 20; // Regular - 3 mantenciones de emergencia
            } else if (mantencionesEmergencia === 4) {
                scoreMantencion = 10; // Problemático - 4 mantenciones de emergencia
            } else {
                scoreMantencion = 0; // Muy problemático - 5+ mantenciones de emergencia
            }
            score += scoreMantencion;

            // Determinar ranking basado en puntaje total
            let ranking;
            if (score >= 85) ranking = 1; // TOP
            else if (score >= 70) ranking = 2; // Muy bueno
            else if (score >= 50) ranking = 3; // Bueno
            else if (score >= 35) ranking = 4; // Regular
            else ranking = 5; // Necesita mejora

            return {
                serie: serie,
                score: score,
                ranking: ranking,
                diasArrendados: diasArrendados,
                mantencionesEmergencia: mantencionesEmergencia,
                scoreDias: scoreDias,
                scoreMantencion: scoreMantencion,
                excluido: false
            };
        });

        // Ordenar por puntaje para ranking correcto
        const herramientasConRanking = datosRanking.filter(h => !h.excluido);
        herramientasConRanking.sort((a, b) => b.score - a.score);

        rankingCalculado = true;
        console.log('Ranking 50-50 calculado:', datosRanking.length, 'herramientas procesadas,', herramientasConRanking.length, 'con ranking válido');

    } catch (error) {
        console.error('Error calculando ranking:', error);
        // Si hay error, asignar datos por defecto
        datosRanking = herramientasCache.map(h => ({
            serie: h.serie,
            score: 0,
            ranking: h.estado === 'Extraviada' || h.estado === 'Fuera de Servicio' ? null : 5,
            diasArrendados: 0,
            mantencionesEmergencia: 0,
            excluido: h.estado === 'Extraviada' || h.estado === 'Fuera de Servicio'
        }));
    }
}

// Función para obtener datos de ranking de una herramienta (MODIFICADA)
function obtenerRanking(serie) {
    if (!rankingCalculado) {
        // Verificar si está excluida por estado
        const herramienta = herramientasCache.find(h => h.serie === serie);
        if (herramienta && (herramienta.estado === 'Extraviada' || herramienta.estado === 'Fuera de Servicio')) {
            return { ranking: null, score: 0, excluido: true, motivoExclusion: herramienta.estado };
        }
        return { ranking: 5, score: 0 };
    }
    
    const datos = datosRanking.find(d => d.serie === serie);
    return datos || { ranking: 5, score: 0 };
}

// NUEVA FUNCIÓN: Categorizar herramientas por estado y tipo
function categorizarHerramientas(herramientas) {
    const categorias = {
        activas: {
            titulo: 'Herramientas Activas',
            items: herramientas.filter(h => h.estado === 'Disponible' || h.estado === 'Arriendo' || h.estado === 'En Mantención' || h.estado === 'X cambio'),
            color: '#28a745'
        },
        problematicas: {
            titulo: 'Herramientas Problemáticas',
            items: herramientas.filter(h => h.estado === 'Fuera de Servicio'),
            color: '#fd7e14'
        },
        perdidas: {
            titulo: 'Herramientas Extraviadas',
            items: herramientas.filter(h => h.estado === 'Extraviada'),
            color: '#dc3545'
        }
    };
    
    return categorias;
}

// Función para obtener el color del ranking
function obtenerColorRanking(ranking) {
    switch(ranking) {
        case 1: return '#28a745'; // Verde - TOP
        case 2: return '#17a2b8'; // Azul claro - Muy bueno
        case 3: return '#ffc107'; // Amarillo - Bueno
        case 4: return '#fd7e14'; // Naranja - Regular
        case 5: return '#dc3545'; // Rojo - Necesita mejora
        default: return '#6c757d'; // Gris
    }
}

// Función para obtener el texto del ranking
function obtenerTextoRanking(ranking) {
    switch(ranking) {
        case 1: return 'TOP';
        case 2: return 'MUY BUENO';
        case 3: return 'BUENO';
        case 4: return 'REGULAR';
        case 5: return 'MEJORAR';
        default: return 'N/A';
    }
}

// BUSCADOR INTELIGENTE MEJORADO
function busquedaInteligente(herramientas, termino) {
    if (!termino || termino.trim() === '') {
        return herramientas;
    }

    const terminoLimpio = termino.toLowerCase().trim();
    
    return herramientas.filter(h => {
        const rankingData = obtenerRanking(h.serie);
        
        // Búsqueda básica en campos principales
        const busquedaBasica = [
            h.id_maquina,
            h.nombre,
            h.serie,
            h.marca,
            h.modelo,
            h.tipo,
            h.estado,
            h.categoria,
            h.ubicacion || ''
        ].some(campo => 
            campo.toString().toLowerCase().includes(terminoLimpio)
        );

        // Búsqueda por ranking
        const busquedaRanking = 
            obtenerTextoRanking(rankingData.ranking).toLowerCase().includes(terminoLimpio) ||
            `ranking ${rankingData.ranking}`.includes(terminoLimpio) ||
            `#${rankingData.ranking}`.includes(terminoLimpio);

        // Búsqueda por métricas
        const busquedaMetricas = 
            // Días arrendados
            (terminoLimpio.includes('dias') && rankingData.diasArrendados > 0) ||
            (terminoLimpio.includes('arrendado') && rankingData.diasArrendados > 0) ||
            // Mantenciones
            (terminoLimpio.includes('mantencion') && rankingData.numeroMantenciones > 0) ||
            (terminoLimpio.includes('mantenimiento') && rankingData.numeroMantenciones > 0) ||
            // Ingresos
            (terminoLimpio.includes('ingreso') && rankingData.ingresosTotales > 0) ||
            (terminoLimpio.includes('ganancia') && rankingData.ingresosTotales > 0);

        // Búsqueda por estado específico
        const busquedaEstado = 
            (terminoLimpio.includes('disponible') && h.estado === 'Disponible') ||
            (terminoLimpio.includes('mantencion') && h.estado === 'En Mantención') ||
            (terminoLimpio.includes('arriendo') && h.estado === 'Arriendo') ||
            (terminoLimpio.includes('fuera') && h.estado === 'Fuera de Servicio') ||
            (terminoLimpio.includes('extraviada') && h.estado === 'Extraviada');

        return busquedaBasica || busquedaRanking || busquedaMetricas || busquedaEstado;
    });
}

// Función para aplicar filtros combinados
function aplicarFiltros() {
    let resultado = [...herramientasCache];

    // Aplicar búsqueda inteligente
    if (busquedaActual) {
        resultado = busquedaInteligente(resultado, busquedaActual);
    }

    // Aplicar filtro de ranking
    if (filtroRankingActual !== 'todos') {
        const rankingFiltro = parseInt(filtroRankingActual);
        resultado = resultado.filter(h => {
            const rankingData = obtenerRanking(h.serie);
            return rankingData.ranking === rankingFiltro;
        });
    }

    herramientasFiltradas = resultado;
    paginaActual = 1;
}

// Función de filtro mejorada
function filtrarTabla() {
    const input = document.getElementById("buscarInput");
    busquedaActual = input.value;
    
    aplicarFiltros();
    mostrarInventario();
    actualizarPaginacion();
}

// Función para filtrar por ranking
function filtrarPorRanking(ranking) {
    filtroRankingActual = ranking;
    aplicarFiltros();
    mostrarInventario();
    actualizarPaginacion();
    
    // Actualizar interfaz del filtro
    actualizarInterfazFiltroRanking();
}

// Actualizar interfaz del filtro de ranking
function actualizarInterfazFiltroRanking() {
    const botones = document.querySelectorAll('.btn-filtro-ranking');
    botones.forEach(btn => {
        btn.classList.remove('activo');
        if (btn.dataset.ranking === filtroRankingActual) {
            btn.classList.add('activo');
        }
    });
}

// Mostrar inventario en la tabla con paginación, RANKING MEJORADO y CATEGORÍAS
function mostrarInventario() {
    const tablaBody = document.querySelector('#tablaInventario tbody');
    
    // Calcular índices para la página actual
    const indiceInicio = (paginaActual - 1) * elementosPorPagina;
    const indiceFin = indiceInicio + elementosPorPagina;
    const herramientasPagina = herramientasFiltradas.slice(indiceInicio, indiceFin);
    
    // Verificar si hay herramientas disponibles para mostrar la columna ubicación
    const hayDisponibles = herramientasPagina.some(h => h.estado === 'Disponible');
    
    // Actualizar encabezados de la tabla
    actualizarEncabezadosTabla(hayDisponibles);
    
    tablaBody.innerHTML = '';

    if (herramientasPagina.length === 0) {
        const filaVacia = document.createElement('tr');
        filaVacia.innerHTML = `<td colspan="100%" style="text-align: center; padding: 20px; color: #666;">No se encontraron herramientas</td>`;
        tablaBody.appendChild(filaVacia);
        return;
    }

    // Categorizar herramientas de la página actual
    const categorias = categorizarHerramientas(herramientasPagina);
    
    // Mostrar herramientas por categorías
    Object.entries(categorias).forEach(([key, categoria]) => {
        if (categoria.items.length > 0) {
            // Fila separadora de categoría
            const filaSeparadora = document.createElement('tr');
            filaSeparadora.innerHTML = `
                <td colspan="100%" style="
                    background: linear-gradient(135deg, ${categoria.color}20, ${categoria.color}10); 
                    color: ${categoria.color}; 
                    font-weight: bold; 
                    text-align: center; 
                    padding: 12px; 
                    font-size: 0.9rem;
                    border-left: 4px solid ${categoria.color};
                ">
                    📊 ${categoria.titulo} (${categoria.items.length} herramientas)
                </td>
            `;
            tablaBody.appendChild(filaSeparadora);

            // Mostrar herramientas de esta categoría
            categoria.items.forEach((h, i) => {
                const fila = document.createElement('tr');

                // Obtener datos de ranking
                const rankingData = obtenerRanking(h.serie);
                
                let estadoClass = '';
                switch(h.estado) {
                    case 'En Mantención':
                        estadoClass = 'style="background-color: #fff3cd;"';
                        break;
                    case 'Disponible':
                        estadoClass = 'style="background-color: #d4edda;"';
                        break;
                    case 'Arriendo':
                        estadoClass = 'style="background-color: #d1ecf1;"';
                        break;
                    case 'Fuera de Servicio':
                        estadoClass = 'style="background-color: #f8d7da;"';
                        break;
                    case 'X cambio':
                        estadoClass = 'style="background-color: #d1ecf1;"';
                        break;
                    case 'Extraviada':
                        estadoClass = 'style="background-color: #c90011ff; color: white;"';
                        break;
                }

                // Construir contenido de ranking
                let rankingHTML = '';
                if (rankingData.excluido || rankingData.ranking === null) {
                    rankingHTML = `
                        <div style="
                            background: #6c757d; 
                            color: white; 
                            padding: 4px 8px; 
                            border-radius: 12px; 
                            font-weight: bold; 
                            font-size: 0.8em; 
                            text-align: center;
                            min-width: 60px;
                            cursor: help;
                        " title="Excluida del ranking: ${rankingData.motivoExclusion || h.estado}">
                            ---<br>
                            <small>SIN RANK</small>
                        </div>
                    `;
                } else {
                    const colorRanking = obtenerColorRanking(rankingData.ranking);
                    const textoRanking = obtenerTextoRanking(rankingData.ranking);
                    
                    const tooltipTexto = `Puntaje Total: ${rankingData.score.toFixed(1)} puntos

🏆 DÍAS DE ARRIENDO (50%):
• Total: ${rankingData.diasArrendados} días
• Puntaje: ${rankingData.scoreDias || 0}/50 pts

🔧 MANTENCIONES EMERGENCIA (50%):
• Total: ${rankingData.mantencionesEmergencia} mantenciones
• Puntaje: ${rankingData.scoreMantencion || 0}/50 pts

📊 ESCALAS DE EVALUACIÓN:
Días Arriendo: 60+=TOP | 40+=Muy Bueno | 30+=Bueno | 20+=Regular | 10+=Bajo
Mantenciones: 0=Perfecto | 1=Muy Bueno | 2=Bueno | 3=Regular | 4+=Problemático`;

                    rankingHTML = `
                        <div style="
                            background: ${colorRanking}; 
                            color: white; 
                            padding: 4px 8px; 
                            border-radius: 12px; 
                            font-weight: bold; 
                            font-size: 0.8em; 
                            text-align: center;
                            min-width: 60px;
                            cursor: help;
                        " title="${tooltipTexto}">
                            #${rankingData.ranking}<br>
                            <small>${textoRanking}</small>
                        </div>
                    `;
                }

                // Construir el HTML de la fila
                let filaHTML = `
                    <td>${rankingHTML}</td>
                    <td>${h.id_maquina}</td>
                    <td>${h.nombre}</td>
                    <td>${h.serie}</td>
                    <td>${h.marca}</td>
                    <td>${h.modelo}</td>
                    <td>${h.tipo}</td>
                    <td ${estadoClass}><strong>${h.estado}</strong></td>
                    <td>${h.imagen ? `<img src="${h.imagen}" class="maquina-img"/>` : 'Sin imagen'}</td>
                    <td>${h.fecha_ingreso}</td>
                    <td style="
                        padding: 6px 8px; 
                        background: ${getCategoriaColor(h.categoria)}; 
                        color: white; 
                        font-weight: bold; 
                        font-size: 0.8rem;
                        text-align: center;
                        border-radius: 4px;
                    ">${h.categoria}</td>
                    <td>${h.peso} kg</td>
                `;

                // Solo agregar la columna ubicación si hay herramientas disponibles en esta página
                if (hayDisponibles) {
                    if (h.estado === 'Disponible') {
                        filaHTML += `<td><strong>${h.ubicacion || 'Sin ubicación'}</strong></td>`;
                    } else {
                        filaHTML += `<td style="color: #6c757d; font-style: italic;">N/A</td>`;
                    }
                }

                filaHTML += `
                    <td>
                        <button class="edit-btn" onclick="editar(${h.id})">Editar</button>
                        <button class="delete-btn" onclick="eliminar(${h.id})">Eliminar</button>
                        ${h.estado !== 'En Mantención' ? 
                            `<button class="mantenimiento-btn" onclick="irAMantencion(${h.id})">Mantención</button>` : 
                            `<button class="mantenimiento-btn" onclick="verEstadoMantencion('${h.serie}')" style="background-color: #6c757d;">En Mantención</button>`
                        }
                        <button class="mantenimiento-btn" onclick="verHistorial('${h.serie}')" style="background-color: #007bff;">Historial</button>
                        <button class="mantenimiento-btn" onclick="verHistorialArriendo('${h.serie}')" style="background-color: #17a2b8;">Historial Arriendo</button>
                        <button class="mantenimiento-btn" onclick="verRankingDetallado('${h.serie}')" style="background-color: #28a745;">📊 Ranking</button>
                        ${h.estado === 'Disponible' ? 
                            `<button class="arriendo-btn" onclick="irAArriendo(${h.id})">Arriendo</button>` : 
                            `<button class="arriendo-btn" onclick="alert('No disponible para arriendo')" style="background-color: #6c757d;">No Disponible</button>`
                        }
                    </td>
                `;

                fila.innerHTML = filaHTML;
                tablaBody.appendChild(fila);
            });
        }
    });

    // Mostrar información de paginación
    mostrarInfoPaginacion();
}

// Actualizar controles de paginación
function actualizarPaginacion() {
    const totalPaginas = Math.ceil(herramientasFiltradas.length / elementosPorPagina);
    const contenedorPaginacion = document.getElementById('paginacion') || crearContenedorPaginacion();
    
    contenedorPaginacion.innerHTML = '';

    if (totalPaginas <= 1) {
        contenedorPaginacion.style.display = 'none';
        return;
    }

    contenedorPaginacion.style.display = 'flex';

    // Botón Anterior
    const btnAnterior = document.createElement('button');
    btnAnterior.textContent = '← Anterior';
    btnAnterior.className = 'btn-paginacion';
    btnAnterior.disabled = paginaActual === 1;
    btnAnterior.onclick = () => cambiarPagina(paginaActual - 1);
    contenedorPaginacion.appendChild(btnAnterior);

    // Mostrar páginas
    const maxPaginasVisibles = 5;
    let paginaInicio = Math.max(1, paginaActual - Math.floor(maxPaginasVisibles / 2));
    let paginaFin = Math.min(totalPaginas, paginaInicio + maxPaginasVisibles - 1);

    // Ajustar si estamos cerca del final
    if (paginaFin - paginaInicio + 1 < maxPaginasVisibles) {
        paginaInicio = Math.max(1, paginaFin - maxPaginasVisibles + 1);
    }

    // Primera página si no está visible
    if (paginaInicio > 1) {
        const btn1 = document.createElement('button');
        btn1.textContent = '1';
        btn1.className = 'btn-paginacion';
        btn1.onclick = () => cambiarPagina(1);
        contenedorPaginacion.appendChild(btn1);

        if (paginaInicio > 2) {
            const btnPuntos = document.createElement('span');
            btnPuntos.textContent = '...';
            btnPuntos.className = 'paginacion-puntos';
            contenedorPaginacion.appendChild(btnPuntos);
        }
    }

    // Páginas visibles
    for (let i = paginaInicio; i <= paginaFin; i++) {
        const btnPagina = document.createElement('button');
        btnPagina.textContent = i;
        btnPagina.className = `btn-paginacion ${i === paginaActual ? 'activa' : ''}`;
        btnPagina.onclick = () => cambiarPagina(i);
        contenedorPaginacion.appendChild(btnPagina);
    }

    // Última página si no está visible
    if (paginaFin < totalPaginas) {
        if (paginaFin < totalPaginas - 1) {
            const btnPuntos = document.createElement('span');
            btnPuntos.textContent = '...';
            btnPuntos.className = 'paginacion-puntos';
            contenedorPaginacion.appendChild(btnPuntos);
        }

        const btnUltima = document.createElement('button');
        btnUltima.textContent = totalPaginas;
        btnUltima.className = 'btn-paginacion';
        btnUltima.onclick = () => cambiarPagina(totalPaginas);
        contenedorPaginacion.appendChild(btnUltima);
    }

    // Botón Siguiente
    const btnSiguiente = document.createElement('button');
    btnSiguiente.textContent = 'Siguiente →';
    btnSiguiente.className = 'btn-paginacion';
    btnSiguiente.disabled = paginaActual === totalPaginas;
    btnSiguiente.onclick = () => cambiarPagina(paginaActual + 1);
    contenedorPaginacion.appendChild(btnSiguiente);
}

// Crear contenedor de paginación si no existe
function crearContenedorPaginacion() {
    const contenedor = document.createElement('div');
    contenedor.id = 'paginacion';
    contenedor.className = 'paginacion';
    
    // Insertar después de la tabla
    const tabla = document.getElementById('tablaInventario');
    tabla.parentNode.insertBefore(contenedor, tabla.nextSibling);
    
    return contenedor;
}

// Cambiar página
function cambiarPagina(nuevaPagina) {
    const totalPaginas = Math.ceil(herramientasFiltradas.length / elementosPorPagina);
    
    if (nuevaPagina < 1 || nuevaPagina > totalPaginas) return;
    
    paginaActual = nuevaPagina;
    mostrarInventario();
    actualizarPaginacion();
    
    // Hacer scroll hacia arriba de la tabla
    const tabla = document.getElementById('tablaInventario');
    tabla.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Reemplaza la función mostrarInfoPaginacion() con esta versión actualizada:

function mostrarInfoPaginacion() {
    let infoElemento = document.getElementById('info-paginacion');
    
    if (!infoElemento) {
        infoElemento = document.createElement('div');
        infoElemento.id = 'info-paginacion';
        infoElemento.className = 'info-paginacion';
        
        // Insertar antes de la tabla
        const tabla = document.getElementById('tablaInventario');
        tabla.parentNode.insertBefore(infoElemento, tabla);
    }
    
    const indiceInicio = (paginaActual - 1) * elementosPorPagina + 1;
    const indiceFin = Math.min(paginaActual * elementosPorPagina, herramientasFiltradas.length);
    const total = herramientasFiltradas.length;
    
    // Contar rankings en resultados filtrados
    const rankings = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    herramientasFiltradas.forEach(h => {
        const rank = obtenerRanking(h.serie).ranking;
        if (rank) rankings[rank]++;
    });
    
    infoElemento.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; padding: 15px; background: #f8f9fa; border-radius: 8px; border: 1px solid #dee2e6;">
            <div>
                <span style="font-weight: bold; color: #495057;">Mostrando ${indiceInicio} - ${indiceFin} de ${total} herramientas</span>
                <div style="font-size: 0.85em; color: #6c757d; margin-top: 5px; padding: 5px; background: #e3f2fd; border-radius: 4px;">
                    <strong>🏆 Sistema de Ranking 50-50:</strong><br>
                    📈 50% Días de Arriendo (60+=TOP, 40+=Muy Bueno, 30+=Bueno, 20+=Regular, 10+=Bajo)<br>
                    🔧 50% Mantenciones de Emergencia (0=Perfecto, 1=Muy Bueno, 2=Bueno, 3=Regular, 4+=Problemático)
                </div>
                ${busquedaActual || filtroRankingActual !== 'todos' ? 
                    `<small style="display: block; color: #6c757d; margin-top: 2px;">
                        ${busquedaActual ? `Búsqueda: "${busquedaActual}"` : ''}
                        ${filtroRankingActual !== 'todos' ? ` | Ranking: ${filtroRankingActual}` : ''}
                    </small>` : ''
                }
            </div>
            <div style="display: flex; flex-wrap: wrap; gap: 8px; align-items: center;">
                <span style="font-size: 0.9em; color: #495057; margin-right: 5px;">Filtrar por ranking:</span>
                <button class="btn-filtro-ranking ${filtroRankingActual === 'todos' ? 'activo' : ''}" 
                        data-ranking="todos" 
                        onclick="filtrarPorRanking('todos')"
                        style="background: #6c757d; color: white; border: none; padding: 4px 8px; border-radius: 4px; font-size: 0.8em; cursor: pointer;">Todos</button>
                <button class="btn-filtro-ranking ${filtroRankingActual === '1' ? 'activo' : ''}" 
                        data-ranking="1" 
                        onclick="filtrarPorRanking('1')"
                        style="background: #28a745; color: white; border: none; padding: 4px 8px; border-radius: 4px; font-size: 0.8em; cursor: pointer;">TOP (${rankings[1]})</button>
                <button class="btn-filtro-ranking ${filtroRankingActual === '2' ? 'activo' : ''}" 
                        data-ranking="2" 
                        onclick="filtrarPorRanking('2')"
                        style="background: #17a2b8; color: white; border: none; padding: 4px 8px; border-radius: 4px; font-size: 0.8em; cursor: pointer;">MB (${rankings[2]})</button>
                <button class="btn-filtro-ranking ${filtroRankingActual === '3' ? 'activo' : ''}" 
                        data-ranking="3" 
                        onclick="filtrarPorRanking('3')"
                        style="background: #ffc107; color: black; border: none; padding: 4px 8px; border-radius: 4px; font-size: 0.8em; cursor: pointer;">B (${rankings[3]})</button>
                <button class="btn-filtro-ranking ${filtroRankingActual === '4' ? 'activo' : ''}" 
                        data-ranking="4" 
                        onclick="filtrarPorRanking('4')"
                        style="background: #fd7e14; color: white; border: none; padding: 4px 8px; border-radius: 4px; font-size: 0.8em; cursor: pointer;">R (${rankings[4]})</button>
                <button class="btn-filtro-ranking ${filtroRankingActual === '5' ? 'activo' : ''}" 
                        data-ranking="5" 
                        onclick="filtrarPorRanking('5')"
                        style="background: #dc3545; color: white; border: none; padding: 4px 8px; border-radius: 4px; font-size: 0.8em; cursor: pointer;">M (${rankings[5]})</button>
                <button onclick="limpiarFiltros()" 
                        style="background: #e9ecef; color: #495057; border: 1px solid #ced4da; padding: 4px 8px; border-radius: 4px; font-size: 0.8em; cursor: pointer; margin-left: 10px;">Limpiar</button>
                <button onclick="recalcularRanking()" 
                        style="background: #007bff; color: white; border: none; padding: 4px 8px; border-radius: 4px; font-size: 0.8em; cursor: pointer;">Actualizar</button>
            </div>
        </div>
    `;
}
// Función para actualizar los encabezados de la tabla dinámicamente
function actualizarEncabezadosTabla(hayDisponibles) {
    const tablaHead = document.querySelector('#tablaInventario thead tr');
    
    if (!tablaHead) return;
    
    // Definir encabezados base
    let encabezados = [
        'Ranking',
        'ID',
        'Nombre',
        'Serie',
        'Marca', 
        'Modelo',
        'Tipo',
        'Estado',
        'Imagen',
        'Fecha Ingreso',
        'Categoría',
        'Peso'
    ];
    
    // Agregar columna ubicación solo si hay herramientas disponibles
    if (hayDisponibles) {
        encabezados.push('Ubicación');
    }
    
    // Agregar columna de acciones al final
    encabezados.push('Acciones');
    
    // Generar HTML de encabezados
    tablaHead.innerHTML = encabezados.map(encabezado => `<th>${encabezado}</th>`).join('');
}

// Función auxiliar para obtener color de categoría
function getCategoriaColor(categoria) {
    const colores = {
        'Eléctrica': '#007bff',
        'Manual': '#28a745', 
        'Soldadura': '#fd7e14',
        'Medición': '#6f42c1',
        'Corte': '#dc3545',
        'Neumática': '#17a2b8',
        'Hidráulica': '#ffc107'
    };
    
    return colores[categoria] || '#6c757d';
}
// Función para limpiar filtros
function limpiarFiltros() {
    // Limpiar búsqueda
    busquedaActual = '';
    document.getElementById('buscarInput').value = '';
    
    // Limpiar filtro de ranking
    filtroRankingActual = 'todos';
    
    // Aplicar cambios
    aplicarFiltros();
    mostrarInventario();
    actualizarPaginacion();
}

// Función para recalcular ranking manualmente - versión actualizada
async function recalcularRanking() {
    const btnActualizar = event.target;
    btnActualizar.disabled = true;
    btnActualizar.textContent = 'Actualizando...';
    
    try {
        rankingCalculado = false;
        await calcularRankingMejorado();
        aplicarFiltros();
        mostrarInventario();
        actualizarPaginacion();
        alert('✅ Ranking actualizado exitosamente con sistema 50-50:\n\n📈 50% Días de Arriendo:\n• 60+ días = TOP\n• 40+ días = Muy Bueno\n• 30+ días = Bueno\n• 20+ días = Regular\n• 10+ días = Bajo\n\n🔧 50% Mantenciones de Emergencia:\n• 0 = Perfecto\n• 1 = Muy Bueno\n• 2 = Bueno\n• 3 = Regular\n• 4+ = Problemático');
    } catch (error) {
        console.error('Error actualizando ranking:', error);
        alert('❌ Error al actualizar el ranking');
    } finally {
        btnActualizar.disabled = false;
        btnActualizar.textContent = 'Actualizar';
    }
}

// Cambiar elementos por página
function cambiarElementosPorPagina(nuevoValor) {
    window.elementosPorPagina = parseInt(nuevoValor);
    paginaActual = 1;
    mostrarInventario();
    actualizarPaginacion();
}

// Función para ir a arriendo con herramienta preseleccionada
async function irAArriendo(herramientaId) {
    const herramienta = herramientasCache.find(h => h.id === herramientaId);
    
    if (!herramienta || herramienta.estado !== 'Disponible') {
        alert('Esta herramienta no está disponible para arriendo');
        return;
    }

    // Guardar la herramienta seleccionada en sessionStorage
    sessionStorage.setItem('herramientaArriendo', JSON.stringify(herramienta));
    
    // Redirigir a la página de arriendo
    window.location.href = 'registrararriendo.html';
}

// Editar herramienta
async function editar(herramientaId) {
    const herramienta = herramientasCache.find(h => h.id === herramientaId);
    
    if (!herramienta) {
        alert('Herramienta no encontrada');
        return;
    }

    document.getElementById('edit-id').value = herramienta.id;
    document.getElementById('edit-nombre').value = herramienta.nombre;
    document.getElementById('edit-serie').value = herramienta.serie;
    document.getElementById('edit-marca').value = herramienta.marca;
    document.getElementById('edit-modelo').value = herramienta.modelo;
    document.getElementById('edit-tipo').value = herramienta.tipo;
    document.getElementById('edit-estado').value = herramienta.estado;
    document.getElementById('edit-imagen').value = herramienta.imagen || '';
    document.getElementById('edit-fecha').value = herramienta.fecha_ingreso;
    document.getElementById('edit-categoria').value = herramienta.categoria;
    document.getElementById('edit-peso').value = herramienta.peso;
    document.getElementById('edit-ubicacion').value = herramienta.ubicacion || '';

    document.getElementById('modalEditar').style.display = 'flex';
}

function cerrarModal() {
    document.getElementById('modalEditar').style.display = 'none';
}

// Guardar edición
async function guardarEdicion() {
    const herramientaId = document.getElementById('edit-id').value;
    
    const datosActualizados = {
        nombre: document.getElementById('edit-nombre').value,
        serie: document.getElementById('edit-serie').value,
        marca: document.getElementById('edit-marca').value,
        modelo: document.getElementById('edit-modelo').value,
        tipo: document.getElementById('edit-tipo').value,
        estado: document.getElementById('edit-estado').value,
        imagen: document.getElementById('edit-imagen').value,
        fecha_ingreso: document.getElementById('edit-fecha').value,
        categoria: document.getElementById('edit-categoria').value,
        peso: parseFloat(document.getElementById('edit-peso').value),
        ubicacion: document.getElementById('edit-ubicacion').value,
        actualizado_en: new Date().toISOString()
    };

    try {
        const { data, error } = await supabaseClient
            .from('herramientas')
            .update(datosActualizados)
            .eq('id', herramientaId)
            .select();

        if (error) {
            console.error('Error updating tool:', error);
            alert('Error al actualizar la herramienta: ' + error.message);
        } else {
            console.log('Tool updated successfully:', data);
            alert('Herramienta actualizada con éxito');
            cerrarModal();
            cargarInventario(); // Recargar la tabla
        }
    } catch (error) {
        console.error('Unexpected error updating tool:', error);
        alert('Error inesperado al actualizar la herramienta');
    }
}

// Eliminar herramienta con clave de seguridad
async function eliminar(herramientaId) {
    // Primera confirmación
    if (!confirm('¿Estás seguro de eliminar esta herramienta?')) {
        return;
    }

    // Solicitar clave de seguridad
    const claveIngresada = prompt('Por seguridad, ingresa la clave de administrador:');
    
    // Verificar que se ingresó una clave
    if (claveIngresada === null) {
        // El usuario canceló
        return;
    }

    // Verificar la clave
    if (claveIngresada !== 'Marco2025') {
        alert('⚠ Clave incorrecta. No se puede eliminar la herramienta.');
        return;
    }

    try {
        const { error } = await supabaseClient
            .from('herramientas')
            .delete()
            .eq('id', herramientaId);

        if (error) {
            console.error('Error deleting tool:', error);
            alert('Error al eliminar la herramienta: ' + error.message);
        } else {
            alert('✅ Herramienta eliminada con éxito');
            cargarInventario(); // Recargar la tabla
        }
    } catch (error) {
        console.error('Unexpected error deleting tool:', error);
        alert('Error inesperado al eliminar la herramienta');
    }
}

// Ir a mantención
async function irAMantencion(herramientaId) {
    const herramienta = herramientasCache.find(h => h.id === herramientaId);
    
    if (!herramienta) {
        alert('Herramienta no encontrada');
        return;
    }

    if (herramienta.estado === 'En Mantención') {
        alert('Esta herramienta ya está en mantención');
        return;
    }

    // Guardar la herramienta seleccionada en sessionStorage
    sessionStorage.setItem('herramientaMantencion', JSON.stringify(herramienta));
    window.location.href = 'registrarmantencion.html';
}

// Ver estado de mantención
async function verEstadoMantencion(numeroSerie) {
    try {
        const { data: mantenciones, error } = await supabaseClient
            .from('mantenciones')
            .select('*')
            .eq('herramienta_serie', numeroSerie)
            .neq('estado', 'Completada')
            .order('creado_en', { ascending: false })
            .limit(1);

        if (error) {
            console.error('Error fetching maintenance:', error);
            alert('Error al obtener información de mantención');
            return;
        }

        if (mantenciones && mantenciones.length > 0) {
            const mantencion = mantenciones[0];
            alert(`Estado de Mantención:\nTipo: ${mantencion.tipo_mantencion}\nEstado: ${mantencion.estado}\nTécnico: ${mantencion.tecnico}\nFecha Programada: ${mantencion.fecha_programada}\nPrioridad: ${mantencion.prioridad}`);
        } else {
            alert('No se encontró información de mantención activa');
        }
    } catch (error) {
        console.error('Unexpected error fetching maintenance:', error);
        alert('Error inesperado al obtener información de mantención');
    }
}

// FUNCIÓN MEJORADA: Ver historial de mantenimiento
async function verHistorial(serieHerramienta) {
    try {
        console.log('Buscando historial para serie:', serieHerramienta);

        // Primero obtener el historial de mantenciones
        const { data: historial, error } = await supabaseClient
            .from('historial_mantenciones')
            .select('*')
            .eq('herramienta_serie', serieHerramienta)
            .order('fecha_fin', { ascending: false });

        if (error) {
            console.error('Error fetching maintenance history:', error);
            alert('Error al obtener historial de mantenciones');
            return;
        }

        const contenedor = document.getElementById('historialContenido');
        contenedor.innerHTML = '';

        if (!historial || historial.length === 0) {
            contenedor.innerHTML = '<p>No hay historial de mantenciones para esta herramienta.</p>';
        } else {
            // Mostrar historial con información básica
            historial.forEach((m, index) => {
                const div = document.createElement('div');
                div.style.cssText = `
                    border: 1px solid #ddd;
                    margin-bottom: 15px;
                    padding: 15px;
                    border-radius: 6px;
                    background: #f8f9fa;
                `;
                
                div.innerHTML = `
                    <h4>Mantención #${index + 1}</h4>
                    <p><strong>Tipo:</strong> ${m.tipo_mantenimiento}</p>
                    <p><strong>Técnico:</strong> ${m.tecnico}</p>
                    <p><strong>Fecha:</strong> ${m.fecha_fin}</p>
                    <p><strong>Costo:</strong> ${Number(m.costo || 0).toLocaleString('es-CL')}</p>
                    ${m.observaciones ? `<p><strong>Observaciones:</strong> ${m.observaciones}</p>` : ''}
                `;
                
                contenedor.appendChild(div);
            });
        }

        // Configurar título del modal
        const modalTitle = document.querySelector('#modalHistorial h2');
        if (modalTitle) {
            modalTitle.textContent = `Historial de Mantenciones - Serie: ${serieHerramienta}`;
        }

        document.getElementById('modalHistorial').style.display = 'flex';
        
    } catch (error) {
        console.error('Error en verHistorial:', error);
        alert('Error al cargar historial de mantenciones');
    }
}

// Ver historial de arriendos - Función mejorada con backup
async function verHistorialArriendo(serie) {
    try {
        console.log('Buscando historial para serie:', serie);
        
        // 1. Buscar arriendos ACTIVOS donde la serie aparezca
        const { data: arriendosActivos, error: errorActivos } = await supabaseClient
            .from('arriendos')
            .select(`
                *,
                historial_arriendos (
                    fecha,
                    tipo,
                    herramienta_serie,
                    herramienta_nombre
                )
            `)
            .or(`herramienta_serie.eq.${serie}`)
            .order('creado_en', { ascending: false });

        if (errorActivos) {
            console.error('Error fetching active rental history:', errorActivos);
        }

        // 2. Buscar arriendos ELIMINADOS (backup) donde la serie aparezca
        const { data: arriendosBackup, error: errorBackup } = await supabaseClient
            .from('arriendos_backup')
            .select('*')
            .or(`herramienta_serie.eq.${serie}`)
            .order('creado_en', { ascending: false });

        if (errorBackup) {
            console.error('Error fetching backup rental history:', errorBackup);
        }

        // 3. Buscar historial de arriendos backup por serie
        const { data: historialBackup, error: errorHistorialBackup } = await supabaseClient
            .from('historial_arriendos_backup')
            .select('*')
            .eq('herramienta_serie', serie)
            .order('fecha', { ascending: false });

        if (errorHistorialBackup) {
            console.error('Error fetching backup history:', errorHistorialBackup);
        }

        const contenedor = document.getElementById('historialContenido');
        contenedor.innerHTML = '';

        // Combinar todos los arriendos
        const todosLosArriendos = [
            ...(arriendosActivos || []).map(a => ({ ...a, esBackup: false })),
            ...(arriendosBackup || []).map(a => ({ ...a, esBackup: true }))
        ];

        // Ordenar por fecha de creación
        todosLosArriendos.sort((a, b) => new Date(b.creado_en) - new Date(a.creado_en));

        if (todosLosArriendos.length === 0) {
            contenedor.innerHTML = `
                <p style="text-align: center; padding: 20px; color: #666;">
                    No hay historial de arriendos para la serie: <strong>${serie}</strong>
                </p>
            `;
        } else {
            // Mostrar contador de arriendos
            const activosCount = arriendosActivos ? arriendosActivos.length : 0;
            const backupCount = arriendosBackup ? arriendosBackup.length : 0;
            
            contenedor.innerHTML = `
                <div style="background: #e3f2fd; padding: 15px; border-radius: 6px; margin-bottom: 20px;">
                    <h4 style="margin: 0 0 10px 0;">📊 Resumen del Historial</h4>
                    <p style="margin: 5px 0;"><strong>Arriendos Activos:</strong> ${activosCount}</p>
                    <p style="margin: 5px 0;"><strong>Arriendos Eliminados:</strong> ${backupCount}</p>
                    <p style="margin: 5px 0;"><strong>Total:</strong> ${todosLosArriendos.length}</p>
                </div>
            `;

            todosLosArriendos.forEach((arriendo, index) => {
                const div = document.createElement('div');
                const esBackup = arriendo.esBackup;
                
                div.style.cssText = `
                    border: 1px solid ${esBackup ? '#ffc107' : '#28a745'};
                    border-left: 5px solid ${esBackup ? '#ffc107' : '#28a745'};
                    margin-bottom: 15px;
                    padding: 15px;
                    border-radius: 6px;
                    background: ${esBackup ? '#fff3cd' : '#f8f9fa'};
                    position: relative;
                `;
                
                const badge = esBackup 
                    ? '<span style="background: #ffc107; color: #212529; padding: 3px 8px; border-radius: 12px; font-size: 0.8em; position: absolute; top: 10px; right: 10px;">📦 ELIMINADO</span>'
                    : '<span style="background: #28a745; color: white; padding: 3px 8px; border-radius: 12px; font-size: 0.8em; position: absolute; top: 10px; right: 10px;">✅ ACTIVO</span>';
                
                div.innerHTML = `
                    ${badge}
                    <h4 style="margin-top: 0; color: ${esBackup ? '#856404' : '#155724'};">
                        Arriendo #${arriendo.id_arriendo || 'S/N'}
                    </h4>
                    <p><strong>Empresa:</strong> ${arriendo.nombre_empresa || 'No especificada'}</p>
                    <p><strong>RUT:</strong> ${arriendo.rut_empresa || 'No especificado'}</p>
                    <p><strong>Fecha Inicio:</strong> ${arriendo.fecha_inicio || 'No especificada'}</p>
                    <p><strong>Fecha Término:</strong> ${arriendo.fecha_devolucion || 'Activo/Sin información'}</p>
                    <p><strong>Estado:</strong> ${arriendo.estado || 'No especificado'}</p>
                    <p><strong>Responsable Entrega:</strong> ${arriendo.responsable_entrega || 'No especificado'}</p>
                    <p><strong>Responsable Recepción:</strong> ${arriendo.responsable_recepcion || 'No especificado'}</p>
                    <p><strong>Valor Arriendo:</strong> ${arriendo.valor_arriendo ? formatearMoneda(arriendo.valor_arriendo) : 'No especificado'}</p>
                    <p><strong>Tipo Arriendo:</strong> ${arriendo.tipo_arriendo || 'mensual'}</p>
                    ${arriendo.administrador ? `<p><strong>Administrador:</strong> ${arriendo.administrador}</p>` : ''}
                    ${arriendo.observaciones_devolucion ? `<p><strong>Observaciones:</strong> ${arriendo.observaciones_devolucion}</p>` : ''}
                    
                    ${!esBackup && arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0 ? `
                        <div style="margin-top: 15px; padding: 10px; background: rgba(0,0,0,0.05); border-radius: 4px;">
                            <strong>📋 Cambios durante el arriendo:</strong>
                            ${arriendo.historial_arriendos.map(h => `
                                <div style="margin: 5px 0; padding: 5px; background: white; border-radius: 3px;">
                                    📅 ${h.fecha} - ${h.tipo} - ${h.herramienta_nombre} (${h.herramienta_serie})
                                </div>
                            `).join('')}
                        </div>
                    ` : ''}
                    
                    ${esBackup ? `
                        <div style="margin-top: 10px; padding: 8px; background: rgba(255,193,7,0.2); border-radius: 4px; font-size: 0.9em;">
                            <strong>⚠️ Nota:</strong> Este arriendo fue eliminado del sistema pero se conserva en el historial de backup.
                        </div>
                    ` : ''}
                `;
                
                contenedor.appendChild(div);
            });
        }

        // Configurar título del modal
        const modalTitle = document.querySelector('#modalHistorial h2');
        if (modalTitle) {
            modalTitle.textContent = `Historial Completo de Arriendos - Serie: ${serie}`;
        }

        document.getElementById('modalHistorial').style.display = 'flex';
        
    } catch (error) {
        console.error('Error en verHistorialArriendo:', error);
        alert('Error al cargar historial de arriendos: ' + error.message);
    }
}



// Cerrar modal de historial
function cerrarHistorial() {
    document.getElementById('modalHistorial').style.display = 'none';
}

// Función para cerrar modal haciendo clic fuera del contenido
function configurarCierreModalClick() {
    const modales = ['modalHistorial', 'modalEditar'];
    
    modales.forEach(modalId => {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.addEventListener('click', function(event) {
                // Si se hace clic en el fondo del modal (no en el contenido)
                if (event.target === modal) {
                    modal.style.display = 'none';
                }
            });
        }
    });
}

// Función auxiliar para formatear moneda (agrega si no la tienes)
function formatearMoneda(valor) {
    if (!valor) return 'No especificado';
    return new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        minimumFractionDigits: 0
    }).format(valor);
}

// FUNCIÓN PARA ABRIR EL MODAL DE RANKING DETALLADO
function verRankingDetallado(serie) {
    const herramienta = herramientasCache.find(h => h.serie === serie);
    const rankingData = obtenerRanking(serie);
    
    if (!herramienta) {
        alert('Herramienta no encontrada');
        return;
    }
    
    // Configurar título del modal
    const modalTitle = document.querySelector('#modalRanking h2');
    if (modalTitle) {
        modalTitle.innerHTML = `
            📊 Análisis de Ranking - ${herramienta.nombre}<br>
            <small style="font-size: 0.7em; color: #6c757d;">Serie: ${serie} | ID: ${herramienta.id_maquina}</small>
        `;
    }
    
    // Generar contenido del modal
    const contenido = document.getElementById('rankingDetalladoContenido');
    
    if (rankingData.excluido) {
        contenido.innerHTML = `
            <div style="text-align: center; padding: 40px; background: #f8d7da; border-radius: 8px; border-left: 4px solid #dc3545;">
                <h3 style="color: #721c24; margin: 0 0 15px 0;">⚠️ Herramienta Excluida del Ranking</h3>
                <p style="color: #721c24; margin: 0; font-size: 1.1em;">
                    <strong>Motivo:</strong> ${rankingData.motivoExclusion}<br>
                    Esta herramienta no participa en el sistema de ranking debido a su estado actual.
                </p>
            </div>
        `;
    } else {
        // Determinar clase de ranking para colores
        const rankingClass = obtenerColorRanking(rankingData.ranking);
        const rankingTexto = obtenerTextoRanking(rankingData.ranking);
        
        contenido.innerHTML = `
            <!-- Resumen del Ranking -->
            <div style="background: linear-gradient(135deg, ${rankingClass}20, ${rankingClass}10); border-radius: 12px; padding: 25px; margin-bottom: 25px; border-left: 5px solid ${rankingClass};">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                    <h3 style="margin: 0; color: ${rankingClass};">🏆 Ranking Actual</h3>
                    <div style="background: ${rankingClass}; color: white; padding: 8px 16px; border-radius: 20px; font-weight: bold; font-size: 1.2em;">
                        #${rankingData.ranking} - ${rankingTexto}
                    </div>
                </div>
                <div style="text-align: center; margin-bottom: 20px;">
                    <div style="font-size: 3em; font-weight: bold; color: ${rankingClass}; margin-bottom: 5px;">
                        ${rankingData.score.toFixed(1)}
                    </div>
                    <div style="color: #6c757d; font-size: 0.9em;">puntos de 100 posibles</div>
                </div>
                
                <!-- Barra de progreso general -->
                <div style="background: #e9ecef; border-radius: 25px; overflow: hidden; margin-bottom: 15px;">
                    <div style="background: linear-gradient(90deg, ${rankingClass}, ${rankingClass}dd); height: 20px; width: ${rankingData.score}%; border-radius: 25px; transition: width 0.5s ease;"></div>
                </div>
                
                <div style="text-align: center; color: #495057; font-size: 0.9em;">
                    Sistema de evaluación 50% Días de Arriendo + 50% Mantenciones de Emergencia
                </div>
            </div>
            
            <!-- Desglose detallado -->
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 25px;">
                <!-- Días de Arriendo -->
                <div style="background: white; border-radius: 10px; padding: 20px; box-shadow: 0 2px 8px rgba(0,0,0,0.08); border-left: 4px solid #007bff;">
                    <h4 style="margin: 0 0 15px 0; color: #007bff; display: flex; align-items: center; gap: 8px;">
                        📈 Días de Arriendo (50%)
                    </h4>
                    <div style="text-align: center; margin-bottom: 15px;">
                        <div style="font-size: 2.5em; font-weight: bold; color: #007bff; margin-bottom: 5px;">
                            ${rankingData.diasArrendados}
                        </div>
                        <div style="color: #6c757d;">días totales</div>
                    </div>
                    
                    <!-- Barra de progreso días -->
                    <div style="background: #e9ecef; border-radius: 15px; overflow: hidden; margin-bottom: 10px;">
                        <div style="background: linear-gradient(90deg, #007bff, #0056b3); height: 15px; width: ${(rankingData.scoreDias/50)*100}%; border-radius: 15px; transition: width 0.5s ease;"></div>
                    </div>
                    
                    <div style="text-align: center; margin-bottom: 15px;">
                        <strong style="color: #007bff;">${rankingData.scoreDias}/50 puntos</strong>
                    </div>
                    
                    <!-- Escala de evaluación -->
                    <div style="background: #f8f9fa; padding: 12px; border-radius: 6px; font-size: 0.85em;">
                        <strong>📊 Escala de Evaluación:</strong><br>
                        <div style="margin-top: 8px; line-height: 1.4;">
                            • 60+ días = TOP (50 pts)<br>
                            • 40-59 días = Muy Bueno (40 pts)<br>
                            • 30-39 días = Bueno (30 pts)<br>
                            • 20-29 días = Regular (20 pts)<br>
                            • 10-19 días = Bajo (10 pts)<br>
                            • <10 días = Muy Bajo (0 pts)
                        </div>
                    </div>
                </div>
                
                <!-- Mantenciones de Emergencia -->
                <div style="background: white; border-radius: 10px; padding: 20px; box-shadow: 0 2px 8px rgba(0,0,0,0.08); border-left: 4px solid #dc3545;">
                    <h4 style="margin: 0 0 15px 0; color: #dc3545; display: flex; align-items: center; gap: 8px;">
                        🔧 Mantenciones Emergencia (50%)
                    </h4>
                    <div style="text-align: center; margin-bottom: 15px;">
                        <div style="font-size: 2.5em; font-weight: bold; color: #dc3545; margin-bottom: 5px;">
                            ${rankingData.mantencionesEmergencia}
                        </div>
                        <div style="color: #6c757d;">mantenciones de emergencia</div>
                    </div>
                    
                    <!-- Barra de progreso mantenciones -->
                    <div style="background: #e9ecef; border-radius: 15px; overflow: hidden; margin-bottom: 10px;">
                        <div style="background: linear-gradient(90deg, #28a745, #20c997); height: 15px; width: ${(rankingData.scoreMantencion/50)*100}%; border-radius: 15px; transition: width 0.5s ease;"></div>
                    </div>
                    
                    <div style="text-align: center; margin-bottom: 15px;">
                        <strong style="color: #28a745;">${rankingData.scoreMantencion}/50 puntos</strong>
                    </div>
                    
                    <!-- Escala de evaluación -->
                    <div style="background: #f8f9fa; padding: 12px; border-radius: 6px; font-size: 0.85em;">
                        <strong>📊 Escala de Evaluación:</strong><br>
                        <div style="margin-top: 8px; line-height: 1.4;">
                            • 0 mantenciones = Perfecto (50 pts)<br>
                            • 1 mantención = Muy Bueno (40 pts)<br>
                            • 2 mantenciones = Bueno (30 pts)<br>
                            • 3 mantenciones = Regular (20 pts)<br>
                            • 4 mantenciones = Problemático (10 pts)<br>
                            • 5+ mantenciones = Muy Problemático (0 pts)
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Información adicional -->
            <div style="background: #f8f9fa; border-radius: 10px; padding: 20px; margin-bottom: 20px;">
                <h4 style="margin: 0 0 15px 0; color: #495057;">📋 Información de la Herramienta</h4>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                    <div><strong>Marca:</strong> ${herramienta.marca}</div>
                    <div><strong>Modelo:</strong> ${herramienta.modelo}</div>
                    <div><strong>Tipo:</strong> ${herramienta.tipo}</div>
                    <div><strong>Estado Actual:</strong> <span style="color: ${herramienta.estado === 'Disponible' ? '#28a745' : '#dc3545'}; font-weight: bold;">${herramienta.estado}</span></div>
                    <div><strong>Categoría:</strong> ${herramienta.categoria}</div>
                    <div><strong>Ubicación:</strong> ${herramienta.ubicacion || 'No especificada'}</div>
                </div>
            </div>
            
            <!-- Recomendaciones -->
            <div style="background: linear-gradient(135deg, #e3f2fd, #bbdefb); border-radius: 10px; padding: 20px; border-left: 4px solid #2196f3;">
                <h4 style="margin: 0 0 15px 0; color: #1976d2;">💡 Recomendaciones para Mejorar</h4>
                <div style="color: #1565c0; line-height: 1.6;">
                    ${generarRecomendaciones(rankingData, herramienta)}
                </div>
            </div>
        `;
    }
    
    // Mostrar el modal
    document.getElementById('modalRanking').style.display = 'flex';
}
// FUNCIÓN PARA GENERAR RECOMENDACIONES
function generarRecomendaciones(rankingData, herramienta) {
    let recomendaciones = [];
    
    // Recomendaciones basadas en días de arriendo
    if (rankingData.diasArrendados < 30) {
        recomendaciones.push("• <strong>Aumentar días de arriendo:</strong> Considerar estrategias de marketing para promover esta herramienta.");
        recomendaciones.push("• <strong>Revisar disponibilidad:</strong> Verificar que la herramienta esté disponible y visible para arriendo.");
    }
    
    // Recomendaciones basadas en mantenciones
    if (rankingData.mantencionesEmergencia > 2) {
        recomendaciones.push("• <strong>Mantenimiento preventivo:</strong> Implementar un programa de mantenimiento más riguroso.");
        recomendaciones.push("• <strong>Análisis de causa raíz:</strong> Investigar por qué esta herramienta requiere tantas mantenciones de emergencia.");
    }
    
    // Recomendaciones generales
    if (rankingData.ranking >= 4) {
        recomendaciones.push("• <strong>Evaluación completa:</strong> Considerar si esta herramienta justifica su mantenimiento o si debe ser reemplazada.");
    }
    
    if (herramienta.estado !== 'Disponible') {
        recomendaciones.push("• <strong>Revisar estado:</strong> La herramienta no está disponible, lo que afecta su potencial de arriendo.");
    }
    
    if (recomendaciones.length === 0) {
        recomendaciones.push("• <strong>¡Excelente rendimiento!</strong> Esta herramienta está funcionando muy bien. Mantener el nivel actual.");
        recomendaciones.push("• <strong>Seguir monitoreando:</strong> Continuar con el programa de mantenimiento preventivo actual.");
    }
    
    return recomendaciones.join('<br>');
}


// FUNCIÓN PARA CERRAR EL MODAL
function cerrarModalRanking() {
    document.getElementById('modalRanking').style.display = 'none';
}
// Cargar inventario al cargar la página
window.onload = function() {
    cargarInventario();
    configurarCierreModalClick();
};