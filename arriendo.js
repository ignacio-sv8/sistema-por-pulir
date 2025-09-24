// arriendo_supabase.js - Sistema de arriendos con Supabase
// Configuración de Supabase
const SUPABASE_URL = 'https://drlrjtloiopzwhqwsgqi.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRybHJqdGxvaW9wendocXdzZ3FpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM0NTAwMzksImV4cCI6MjA2OTAyNjAzOX0.7f1255DDCGnNuxIOPCsXnH6RoF30l3SkLvv6f2YLXNA';

// Inicializar cliente de Supabase
const { createClient } = supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let arriendos = [];
let herramientasDisponibles = [];

// 1. Función window.onload mejorada con manejo de errores
window.onload = function() {
    console.log('Iniciando carga de la aplicación...');
    try {
        cargarArriendos();
        cargarHerramientasDisponibles();
        cargarArriendosCompletados();
        
        // Asegurar que todos los modales estén cerrados al cargar
        cerrarTodosLosModales();
        
        console.log('Aplicación cargada correctamente');
    } catch (error) {
        console.error('Error en window.onload:', error);
        mostrarAlerta('Error al cargar la aplicación', 'error');
    }
};

// Función para formatear valor con tipo de arriendo
function formatearValorConTipo(valor, tipo) {
    if (!valor) return 'No especificado';
    const valorFormateado = new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        minimumFractionDigits: 0
    }).format(valor);
    
    const tipoTexto = tipo === 'diario' ? '/día' : '/mes';
    return `${valorFormateado}${tipoTexto}`;
}

// 6. Función cargarArriendos mejorada con manejo de errores
async function cargarArriendos() {
    try {
        console.log('Cargando arriendos...');
        
        const { data: arriendosData, error } = await supabaseClient
            .from('arriendos')
            .select(`
                *,
                historial_arriendos (
                    fecha,
                    tipo,
                    herramienta_id,
                    herramienta_serie,
                    herramienta_nombre,
                    herramienta_marca,
                    herramienta_modelo,
                    numero_guia,
                    foto_guia,
                    valor_arriendo,
                    observaciones
                )
            `)
            .eq('estado', 'Activo')
            .order('creado_en', { ascending: false });

        if (error) {
            console.error('Error loading arriendos:', error);
            mostrarAlerta('Error al cargar arriendos: ' + error.message, 'error');
            return;
        }

        arriendos = arriendosData || [];
        console.log('Arriendos cargados:', arriendos.length);
        
        mostrarArriendosActivos();
    } catch (error) {
        console.error('Unexpected error in cargarArriendos:', error);
        mostrarAlerta('Error inesperado al cargar arriendos', 'error');
    }
}

// 7. Función para manejar errores globales de JavaScript
window.onerror = function(message, source, lineno, colno, error) {
    console.error('Error JavaScript detectado:', {
        message: message,
        source: source,
        line: lineno,
        column: colno,
        error: error
    });
    return false; // No prevenir el comportamiento predeterminado
};

// 8. Event listener para cerrar modales al hacer clic fuera
document.addEventListener('DOMContentLoaded', function() {
    // Cerrar modal al hacer clic fuera
    window.addEventListener('click', function(event) {
        const modales = ['modalEditar', 'modalCambiar', 'modalCompletar'];
        modales.forEach(modalId => {
            const modal = document.getElementById(modalId);
            if (modal && event.target === modal) {
                modal.style.display = 'none';
            }
        });
    });
});

// 3. Función mostrarArriendosActivos CORREGIDA (con campo Administrador)
function mostrarArriendosActivos() {
    const container = document.getElementById('arriendosContainer');

    if (arriendos.length === 0) {
        container.innerHTML = '<div class="no-arriendos">No hay arriendos activos</div>';
        return;
    }

    container.innerHTML = '';

    arriendos.forEach((arriendo, index) => {
        try {
            // Obtener la herramienta actual del historial o la inicial
            const herramientaActual = arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0
                ? arriendo.historial_arriendos[arriendo.historial_arriendos.length - 1]
                : {
                    herramienta_nombre: arriendo.herramienta_nombre,
                    herramienta_marca: arriendo.herramienta_marca,
                    herramienta_modelo: arriendo.herramienta_modelo,
                    herramienta_serie: arriendo.herramienta_serie
                };

            const card = document.createElement('div');
            card.className = 'arriendo-card';

            card.innerHTML = `
                <h3>${arriendo.id_arriendo}</h3>
                <div class="arriendo-info">
                    <div><strong>Empresa:</strong> <span>${arriendo.nombre_empresa}</span></div>
                    <div><strong>RUT:</strong> <span>${arriendo.rut_empresa}</span></div>
                    <div><strong>Fecha Inicio:</strong> <span>${arriendo.fecha_inicio}</span></div>
                    <div><strong>Valor Arriendo:</strong> <span>${formatearValorConTipo(arriendo.valor_arriendo, arriendo.tipo_arriendo)}</span></div>
                    <div><strong>Tipo:</strong> <span class="tipo-arriendo ${arriendo.tipo_arriendo || 'mensual'}">${(arriendo.tipo_arriendo || 'mensual').charAt(0).toUpperCase() + (arriendo.tipo_arriendo || 'mensual').slice(1)}</span></div>
                    <div><strong>Responsable:</strong> <span>${arriendo.responsable_entrega}</span></div>
                    <div><strong>Administrador:</strong> <span>${arriendo.administrador || 'No asignado'}</span></div>
                    <div><strong>Dirección:</strong> <span>${arriendo.direccion_entrega}</span></div>
                </div>
                
                <div class="herramienta-info">
                    <h4>Herramienta Actual</h4>
                    <div><strong>Nombre:</strong> ${herramientaActual.herramienta_nombre}</div>
                    <div><strong>Marca:</strong> ${herramientaActual.herramienta_marca}</div>
                    <div><strong>Modelo:</strong> ${herramientaActual.herramienta_modelo}</div>
                    <div><strong>Serie:</strong> ${herramientaActual.herramienta_serie}</div>
                </div>

                ${arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0 ? `
                    <div class="historial-section">
                        <h4>Historial de Cambios</h4>
                        ${arriendo.historial_arriendos.map(h => `
                            <div class="historial-item">
                                <strong>Fecha:</strong> ${h.fecha} <br>
                                <strong>Tipo:</strong> ${h.tipo} <br>
                                <strong>Herramienta:</strong> ${h.herramienta_nombre} - ${h.herramienta_marca} ${h.herramienta_modelo} (Serie: ${h.herramienta_serie})<br>
                                <strong>Número Guía:</strong> ${h.numero_guia || 'N/A'} <br>
                                <strong>Observaciones:</strong> ${limpiarObservaciones(h.observaciones)} <br>
                                ${h.foto_guia ? `<img src="${h.foto_guia}" alt="Foto Guía" style="max-width:150px; margin-top:8px; border-radius:4px; border:1px solid #ccc;">` : ''}
                            </div>
                        `).join('')}
                    </div>
                ` : ''}
                
                <div class="acciones">
                    <button class="btn btn-editar" onclick="abrirModalEditar(${arriendo.id})">
                        Editar
                    </button>
                    <button class="btn btn-cambiar" onclick="abrirModalCambiar(${arriendo.id})">
                        Cambiar
                    </button>
                    <button class="btn btn-completar" onclick="abrirModalCompletar(${arriendo.id})">
                        Completar
                    </button>
                </div>
            `;
            
            container.appendChild(card);
        } catch (error) {
            console.error('Error creando tarjeta de arriendo:', error);
        }
    });
}

// Obtener información completa de herramienta por serie
async function obtenerHerramientaPorSerie(serie) {
    try {
        const { data: herramienta, error } = await supabaseClient
            .from('herramientas')
            .select('*')
            .eq('serie', serie)
            .single();

        if (error) {
            console.error('Error getting tool by serie:', error);
            return null;
        }

        return herramienta;
    } catch (error) {
        console.error('Error in obtenerHerramientaPorSerie:', error);
        return null;
    }
}

// Cargar herramientas disponibles desde Supabase
async function cargarHerramientasDisponibles() {
    try {
        const { data: herramientas, error } = await supabaseClient
            .from('herramientas')
            .select('*')
            .eq('estado', 'Disponible')
            .order('nombre');

        if (error) {
            console.error('Error loading tools:', error);
            return;
        }

        herramientasDisponibles = herramientas || [];
        
    } catch (error) {
        console.error('Unexpected error loading tools:', error);
    }
}

// Función actualizada para mostrar las herramientas filtradas (con ID personalizado)
function mostrarHerramientasFiltradas(herramientasFiltradas) {
    const resultsContainer = document.getElementById('herramientas-results');
    resultsContainer.innerHTML = '';
    
    if (herramientasFiltradas.length === 0) {
        resultsContainer.innerHTML = '<div class="no-results">No se encontraron herramientas</div>';
        return;
    }
    
    herramientasFiltradas.forEach((herramienta, indexOriginal) => {
        // Buscar el índice original en el array completo
        const originalIndex = herramientasDisponibles.findIndex(h => h.id === herramienta.id);
        
        const item = document.createElement('div');
        item.className = 'herramienta-item';
        item.innerHTML = `
            <div class="herramienta-info">
                <strong>ID:</strong> ${herramienta.id_maquina} - <strong>Nombre:</strong> ${herramienta.nombre} - <strong>Serie:</strong> ${herramienta.serie}
            </div>
        `;
        
        item.addEventListener('click', function() {
            seleccionarHerramienta(herramienta, originalIndex);
        });
        
        resultsContainer.appendChild(item);
    });
}

// Función actualizada para seleccionar una herramienta (con ID personalizado)
function seleccionarHerramienta(herramienta, index) {
    // Remover selección anterior
    document.querySelectorAll('.herramienta-item').forEach(item => {
        item.classList.remove('selected');
    });
    
    // Marcar como seleccionada
    event.target.closest('.herramienta-item').classList.add('selected');
    
    // Guardar la selección
    document.getElementById('herramienta-seleccionada').value = index;
    document.getElementById('herramienta-display').textContent = `${herramienta.id_maquina} - ${herramienta.nombre} - Serie: ${herramienta.serie}`;
}

// Función actualizada para filtrar herramientas (busca por ID personalizado)
function filtrarHerramientas() {
    const searchTerm = document.getElementById('search-herramienta').value.toLowerCase();
    
    if (searchTerm.length === 0) {
        document.getElementById('herramientas-results').innerHTML = '';
        return;
    }
    
    const herramientasFiltradas = herramientasDisponibles.filter(herramienta => 
        herramienta.id_maquina.toString().toLowerCase().includes(searchTerm) || 
        herramienta.nombre.toLowerCase().includes(searchTerm) ||
        herramienta.serie.toLowerCase().includes(searchTerm)
    );
    
    mostrarHerramientasFiltradas(herramientasFiltradas);
}

// Función abrirModalEditar actualizada para incluir campo administrador
async function abrirModalEditar(arriendoId) {
    const arriendo = arriendos.find(a => a.id === arriendoId);
    if (!arriendo) {
        mostrarAlerta('Arriendo no encontrado', 'error');
        return;
    }
    
    // Cargar todos los datos en los campos
    document.getElementById('edit-index').value = arriendoId;
    document.getElementById('edit-nombreEmpresa').value = arriendo.nombre_empresa || '';
    document.getElementById('edit-rutEmpresa').value = arriendo.rut_empresa || '';
    document.getElementById('edit-fechaInicio').value = arriendo.fecha_inicio || '';
    document.getElementById('edit-responsableEntrega').value = arriendo.responsable_entrega || '';
    document.getElementById('edit-administrador').value = arriendo.administrador || ''; // NUEVO CAMPO
    document.getElementById('edit-direccionEntrega').value = arriendo.direccion_entrega || '';
    
    // Cargar valor de arriendo si existe
    const valorArriendoInput = document.getElementById('edit-valorArriendo');
    if (valorArriendoInput) {
        valorArriendoInput.value = arriendo.valor_arriendo || '';
    }
    
    // Establecer el tipo de arriendo
    const tipoArriendo = arriendo.tipo_arriendo || 'mensual';
    const radioMensual = document.getElementById('edit-tipoMensual');
    const radioDiario = document.getElementById('edit-tipoDiario');
    
    if (radioMensual && radioDiario) {
        if (tipoArriendo === 'diario') {
            radioDiario.checked = true;
            radioMensual.checked = false;
        } else {
            radioMensual.checked = true;
            radioDiario.checked = false;
        }
        
        // Actualizar preview si existe la función
        if (typeof actualizarPreviewEdicion === 'function') {
            actualizarPreviewEdicion();
        }
    }
    
    document.getElementById('modalEditar').style.display = 'flex';
}

// Función guardarEdicion actualizada para incluir administrador
async function guardarEdicion() {
    const arriendoId = document.getElementById('edit-index').value;
    
    // Obtener el tipo de arriendo seleccionado
    const tipoArriendoRadio = document.querySelector('input[name="editTipoArriendo"]:checked');
    const tipoArriendo = tipoArriendoRadio ? tipoArriendoRadio.value : 'mensual';
    
    // Obtener el valor del arriendo
    const valorArriendoInput = document.getElementById('edit-valorArriendo');
    const valorArriendo = valorArriendoInput && valorArriendoInput.value ? parseFloat(valorArriendoInput.value) : null;
    
    const datosActualizados = {
        nombre_empresa: document.getElementById('edit-nombreEmpresa').value,
        rut_empresa: document.getElementById('edit-rutEmpresa').value,
        fecha_inicio: document.getElementById('edit-fechaInicio').value,
        responsable_entrega: document.getElementById('edit-responsableEntrega').value,
        administrador: document.getElementById('edit-administrador').value, // NUEVO CAMPO
        direccion_entrega: document.getElementById('edit-direccionEntrega').value,
        valor_arriendo: valorArriendo,
        tipo_arriendo: tipoArriendo
    };

    try {
        const { error } = await supabaseClient
            .from('arriendos')
            .update(datosActualizados)
            .eq('id', arriendoId);

        if (error) {
            console.error('Error updating arriendo:', error);
            mostrarAlerta('Error al actualizar arriendo: ' + error.message, 'error');
            return;
        }

        mostrarAlerta('Arriendo editado exitosamente', 'success');
        cerrarModal();
        cargarArriendos(); // Recargar los datos actualizados
    } catch (error) {
        console.error('Unexpected error:', error);
        mostrarAlerta('Error inesperado: ' + error.message, 'error');
    }
}

function cerrarModalCompletar() {
    document.getElementById('modalCompletar').style.display = 'none';
    document.getElementById('formCompletar').reset();
    document.getElementById('previewDevolucion').style.display = 'none';
}

function previewImage(input, previewId) {
    const preview = document.getElementById(previewId);
    const file = input.files[0];
    
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            preview.src = e.target.result;
            preview.style.display = 'block';
        };
        reader.readAsDataURL(file);
    }
}

function mostrarAlerta(mensaje, tipo) {
    const alertContainer = document.getElementById('alertContainer');
    alertContainer.innerHTML = `
        <div class="alert alert-${tipo}">
            ${mensaje}
        </div>
    `;
    setTimeout(() => {
        alertContainer.innerHTML = '';
    }, 3000);
}

// Función corregida para guardarCambio - crea mantenimiento automáticamente
async function guardarCambio() {
    const arriendoId = document.getElementById('cambiar-index').value;
    const herramientaIndex = document.getElementById('herramienta-seleccionada').value;
    
    if (herramientaIndex === '') {
        mostrarAlerta('Debe seleccionar una herramienta', 'error');
        return;
    }
    
    const nuevaHerramienta = herramientasDisponibles[herramientaIndex];
    const arriendoActual = arriendos.find(a => a.id == arriendoId);
    
    if (!arriendoActual) {
        mostrarAlerta('Arriendo no encontrado', 'error');
        return;
    }

    try {
        // Obtener herramienta anterior
        const herramientaAnterior = arriendoActual.historial_arriendos && arriendoActual.historial_arriendos.length > 0
            ? arriendoActual.historial_arriendos[arriendoActual.historial_arriendos.length - 1]
            : {
                herramienta_serie: arriendoActual.herramienta_serie,
                herramienta_nombre: arriendoActual.herramienta_nombre,
                herramienta_marca: arriendoActual.herramienta_marca,
                herramienta_modelo: arriendoActual.herramienta_modelo
            };

        // Obtener la información completa de la herramienta anterior incluyendo el ID
        const herramientaAnteriorCompleta = await obtenerHerramientaPorSerie(herramientaAnterior.herramienta_serie);
        
        if (!herramientaAnteriorCompleta) {
            mostrarAlerta('Error al obtener información de la herramienta anterior', 'error');
            return;
        }

        // 1. Crear registro de mantenimiento automáticamente para la herramienta anterior
        const fechaActual = new Date().toISOString().split('T')[0];
        const mantencionData = {
            herramienta_id: herramientaAnteriorCompleta.id,
            herramienta_serie: herramientaAnteriorCompleta.serie,
            tipo_mantenimiento: 'Correctiva',
            prioridad: 'Media',
            tipo_falla: 'DanoUsoYMantenimiento',
            fecha_programada: fechaActual,
            tecnico: 'Por asignar',
            costo: 0,
            estado: 'En espera de mantención',
            ubicacion: 'Taller',
            observaciones: `Herramienta retornada de arriendo ${arriendoActual.id_arriendo} - Cambio por ID ${nuevaHerramienta.id_maquina}`
        };

        const { error: mantencionError } = await supabaseClient
            .from('mantenimientos')
            .insert([mantencionData]);

        if (mantencionError) {
            console.error('Error al crear mantención:', mantencionError);
            mostrarAlerta('Error al crear registro de mantención', 'error');
            return;
        }

        // 2. Actualizar estado de herramienta anterior a "En Mantención"
        await actualizarEstadoHerramienta(herramientaAnterior.herramienta_serie, 'En Mantención');
        
        // 3. Actualizar estado de nueva herramienta a "Arriendo"
        await actualizarEstadoHerramienta(nuevaHerramienta.serie, 'Arriendo');
        
        // 4. Crear observación del cambio
        const observacionCambio = `Cambio de herramienta: ID ${herramientaAnteriorCompleta.id_maquina} por ID ${nuevaHerramienta.id_maquina}`;
        
        // 5. Agregar al historial
        const { error: historialError } = await supabaseClient
            .from('historial_arriendos')
            .insert({
                arriendo_id: arriendoId,
                fecha: fechaActual,
                tipo: 'Cambio de Herramienta',
                herramienta_id: nuevaHerramienta.id,
                herramienta_serie: nuevaHerramienta.serie,
                herramienta_nombre: nuevaHerramienta.nombre,
                herramienta_marca: nuevaHerramienta.marca,
                herramienta_modelo: nuevaHerramienta.modelo,
                numero_guia: document.getElementById('nuevo-numeroGuia').value,
                foto_guia: document.getElementById('previewNuevaGuia').src || null,
                valor_arriendo: arriendoActual.valor_arriendo,
                observaciones: observacionCambio
            });

        if (historialError) {
            console.error('Error adding to history:', historialError);
            mostrarAlerta('Error al agregar al historial', 'error');
            return;
        }

        mostrarAlerta('Herramienta cambiada exitosamente. La herramienta anterior ha sido enviada a mantención automáticamente.', 'success');
        
        cerrarModalCambiar();
        cargarArriendos();
        cargarHerramientasDisponibles();

        // Redirigir a mantencion.html en lugar de registrarmantencion.html
        setTimeout(() => {
            window.location.href = 'mantencion.html';
        }, 2000);

    } catch (error) {
        console.error('Error in guardarCambio:', error);
        mostrarAlerta('Error inesperado', 'error');
    }
}

// Completar arriendo
async function completarArriendo() {
    const arriendoId = document.getElementById('completar-index').value;
    const arriendoActual = arriendos.find(a => a.id == arriendoId);
    
    if (!arriendoActual) {
        mostrarAlerta('Arriendo no encontrado', 'error');
        return;
    }

    try {
        // Obtener herramienta actual
        const herramientaActual = arriendoActual.historial_arriendos && arriendoActual.historial_arriendos.length > 0
            ? arriendoActual.historial_arriendos[arriendoActual.historial_arriendos.length - 1]
            : {
                herramienta_serie: arriendoActual.herramienta_serie,
                herramienta_nombre: arriendoActual.herramienta_nombre,
                herramienta_marca: arriendoActual.herramienta_marca,
                herramienta_modelo: arriendoActual.herramienta_modelo
            };

        // Obtener información completa de la herramienta actual
        const herramientaCompleta = await obtenerHerramientaPorSerie(herramientaActual.herramienta_serie);

        // Actualizar estado de herramienta a Disponible
        await actualizarEstadoHerramienta(herramientaActual.herramienta_serie, 'Disponible');
        
        // Agregar al historial de devolución
        const { error: historialError } = await supabaseClient
            .from('historial_arriendos')
            .insert({
                arriendo_id: arriendoId,
                fecha: document.getElementById('fechaDevolucion').value,
                tipo: 'Devolución',
                herramienta_id: herramientaCompleta?.id || null,
                herramienta_serie: herramientaActual.herramienta_serie,
                herramienta_nombre: herramientaActual.herramienta_nombre,
                herramienta_marca: herramientaActual.herramienta_marca,
                herramienta_modelo: herramientaActual.herramienta_modelo,
                numero_guia: document.getElementById('numeroGuiaDevolucion').value,
                foto_guia: document.getElementById('previewDevolucion').src || null,
                valor_arriendo: arriendoActual.valor_arriendo,
                observaciones: `Devolución completada - ID máquina: ${herramientaCompleta?.id_maquina || 'N/A'}`
            });

        if (historialError) {
            console.error('Error adding to history:', historialError);
            mostrarAlerta('Error al agregar al historial', 'error');
            return;
        }

        // Actualizar arriendo como completado
        const { error: updateError } = await supabaseClient
            .from('arriendos')
            .update({
                estado: 'Completado',
                fecha_devolucion: document.getElementById('fechaDevolucion').value,
                responsable_recepcion: document.getElementById('responsableRecepcion').value,
                numero_guia_devolucion: document.getElementById('numeroGuiaDevolucion').value,
                foto_guia_devolucion: document.getElementById('previewDevolucion').src || null,
                observaciones_devolucion: document.getElementById('observacionesDevolucion').value
            })
            .eq('id', arriendoId);

        if (updateError) {
            console.error('Error updating arriendo:', updateError);
            mostrarAlerta('Error al completar arriendo', 'error');
            return;
        }

        mostrarAlerta('Arriendo completado exitosamente', 'success');
        cerrarModalCompletar();
        cargarArriendos();
        cargarHerramientasDisponibles();
    } catch (error) {
        console.error('Error completing arriendo:', error);
        mostrarAlerta('Error inesperado', 'error');
    }
}

// Actualizar estado de herramienta
async function actualizarEstadoHerramienta(serie, nuevoEstado) {
    try {
        const { error } = await supabaseClient
            .from('herramientas')
            .update({ estado: nuevoEstado })
            .eq('serie', serie);

        if (error) {
            console.error('Error updating tool status:', error);
            throw error;
        }
    } catch (error) {
        console.error('Error in actualizarEstadoHerramienta:', error);
        throw error;
    }
}

// Cargar arriendos completados
async function cargarArriendosCompletados() {
    try {
        const { data: arriendosCompletados, error } = await supabaseClient
            .from('arriendos')
            .select(`
                *,
                historial_arriendos (
                    fecha,
                    tipo,
                    herramienta_id,
                    herramienta_serie,
                    herramienta_nombre,
                    herramienta_marca,
                    herramienta_modelo,
                    numero_guia,
                    foto_guia,
                    valor_arriendo,
                    observaciones
                )
            `)
            .eq('estado', 'Completado')
            .order('fecha_devolucion', { ascending: false });

        if (error) {
            console.error('Error loading completed arriendos:', error);
            return;
        }

        mostrarArriendosCompletados(arriendosCompletados || []);
    } catch (error) {
        console.error('Unexpected error loading completed arriendos:', error);
    }
}

// 5. Función mostrarArriendosCompletados CORREGIDA (con campo Administrador)
function mostrarArriendosCompletados(arriendosCompletados) {
    const container = document.getElementById('arriendosCompletadosContainer');
    if (!container) return; // Si no existe el contenedor, salir

    if (arriendosCompletados.length === 0) {
        container.innerHTML = '<div class="no-arriendos">No hay arriendos completados</div>';
        return;
    }

    container.innerHTML = '';

    arriendosCompletados.forEach((arriendo) => {
        try {
            const herramientaActual = arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0
                ? arriendo.historial_arriendos[arriendo.historial_arriendos.length - 1]
                : {
                    herramienta_nombre: arriendo.herramienta_nombre,
                    herramienta_marca: arriendo.herramienta_marca,
                    herramienta_modelo: arriendo.herramienta_modelo,
                    herramienta_serie: arriendo.herramienta_serie
                };

            const card = document.createElement('div');
            card.className = 'arriendo-card completado';

            card.innerHTML = `
                <h3>${arriendo.id_arriendo} (Completado)</h3>
                <div class="arriendo-info">
                    <div><strong>Empresa:</strong> <span>${arriendo.nombre_empresa}</span></div>
                    <div><strong>RUT:</strong> <span>${arriendo.rut_empresa}</span></div>
                    <div><strong>Fecha Inicio:</strong> <span>${arriendo.fecha_inicio}</span></div>
                    <div><strong>Fecha Término:</strong> <span>${arriendo.fecha_devolucion || 'N/A'}</span></div>
                    <div><strong>Valor Arriendo:</strong> <span>${formatearValorConTipo(arriendo.valor_arriendo, arriendo.tipo_arriendo)}</span></div>
                    <div><strong>Tipo:</strong> <span class="tipo-arriendo ${arriendo.tipo_arriendo || 'mensual'}">${(arriendo.tipo_arriendo || 'mensual').charAt(0).toUpperCase() + (arriendo.tipo_arriendo || 'mensual').slice(1)}</span></div>
                    <div><strong>Responsable Entrega:</strong> <span>${arriendo.responsable_entrega}</span></div>
                    <div><strong>Administrador:</strong> <span>${arriendo.administrador || 'No asignado'}</span></div>
                    <div><strong>Responsable Recepción:</strong> <span>${arriendo.responsable_recepcion || 'N/A'}</span></div>
                    <div><strong>Dirección:</strong> <span>${arriendo.direccion_entrega}</span></div>
                </div>

                <div class="herramienta-info">
                    <h4>Herramienta Final</h4>
                    <div><strong>Nombre:</strong> ${herramientaActual.herramienta_nombre}</div>
                    <div><strong>Marca:</strong> ${herramientaActual.herramienta_marca}</div>
                    <div><strong>Modelo:</strong> ${herramientaActual.herramienta_modelo}</div>
                    <div><strong>Serie:</strong> ${herramientaActual.herramienta_serie}</div>
                </div>

                ${arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0 ? `
                    <div class="historial-section">
                        <h4>Historial de Cambios</h4>
                        ${arriendo.historial_arriendos.map(h => `
                            <div class="historial-item">
                                <strong>Fecha:</strong> ${h.fecha} <br>
                                <strong>Tipo:</strong> ${h.tipo} <br>
                                <strong>Herramienta:</strong> ${h.herramienta_nombre} (${h.herramienta_marca} ${h.herramienta_modelo}) (Serie: ${h.herramienta_serie})<br>
                                <strong>Número Guía:</strong> ${h.numero_guia || 'N/A'} <br>
                                <strong>Observaciones:</strong> ${limpiarObservaciones(h.observaciones)} <br>
                                ${h.foto_guia ? `<img src="${h.foto_guia}" alt="Foto Guía" style="max-width:150px; margin-top:8px; border-radius:4px; border:1px solid #ccc;">` : ''}
                            </div>
                        `).join('')}
                    </div>
                ` : ''}
            `;

            container.appendChild(card);
        } catch (error) {
            console.error('Error creando tarjeta de arriendo completado:', error);
        }
    });
}

// Función para abrir modal de completar arriendo
async function abrirModalCompletar(arriendoId) {
    const arriendo = arriendos.find(a => a.id === arriendoId);
    if (!arriendo) return;
    
    document.getElementById('completar-index').value = arriendoId;
    
    // Establecer fecha actual como predeterminada
    const hoy = new Date().toISOString().split('T')[0];
    document.getElementById('fechaDevolucion').value = hoy;
    
    // Limpiar campos
    document.getElementById('responsableRecepcion').value = '';
    document.getElementById('numeroGuiaDevolucion').value = '';
    document.getElementById('observacionesDevolucion').value = '';
    document.getElementById('previewDevolucion').style.display = 'none';
    
    document.getElementById('modalCompletar').style.display = 'flex';
}

// Función para abrir modal de cambiar herramienta
async function abrirModalCambiar(arriendoId) {
    const arriendo = arriendos.find(a => a.id === arriendoId);
    if (!arriendo) return;
    
    document.getElementById('cambiar-index').value = arriendoId;
    
    // Limpiar campos
    document.getElementById('search-herramienta').value = '';
    document.getElementById('herramienta-seleccionada').value = '';
    document.getElementById('herramienta-display').textContent = 'Ninguna herramienta seleccionada';
    document.getElementById('nuevo-numeroGuia').value = '';
    document.getElementById('previewNuevaGuia').style.display = 'none';
    document.getElementById('herramientas-results').innerHTML = '';
    
    document.getElementById('modalCambiar').style.display = 'flex';
}

// Función para cerrar modal general
function cerrarModal() {
    document.getElementById('modalEditar').style.display = 'none';
    document.getElementById('formEditar').reset();
}

// Función para cerrar modal de cambiar
function cerrarModalCambiar() {
    document.getElementById('modalCambiar').style.display = 'none';
    document.getElementById('formCambiar').reset();
    document.getElementById('herramientas-results').innerHTML = '';
    document.getElementById('herramienta-display').textContent = 'Ninguna herramienta seleccionada';
    document.getElementById('previewNuevaGuia').style.display = 'none';
}

// Función para actualizar preview del valor en edición
function actualizarPreviewEdicion() {
    const valor = document.getElementById('edit-valorArriendo').value;
    const tipo = document.querySelector('input[name="editTipoArriendo"]:checked')?.value || 'mensual';
    const preview = document.getElementById('edit-valorPreview');
    
    if (valor && !isNaN(valor)) {
        const valorFormateado = new Intl.NumberFormat('es-CL', {
            style: 'currency',
            currency: 'CLP',
            minimumFractionDigits: 0
        }).format(valor);
        
        const tipoTexto = tipo === 'diario' ? '/día' : '/mes';
        preview.textContent = `${valorFormateado}${tipoTexto}`;
    } else {
        preview.textContent = '';
    }
}

// 2. Función para cerrar todos los modales al cargar
function cerrarTodosLosModales() {
    const modales = ['modalEditar', 'modalCambiar', 'modalCompletar'];
    modales.forEach(modalId => {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.style.display = 'none';
        }
    });
}

// 4. Función para limpiar observaciones (quitar información del valor)
function limpiarObservaciones(observaciones) {
    if (!observaciones) return 'N/A';
    
    // Remover cualquier mención de "Valor:" seguido de números y moneda
    let observacionesLimpias = observaciones.replace(/\s*-\s*Valor:\s*\$[\d,.]+\s*(diario|mensual|\/día|\/mes)?\s*/gi, '');
    
    // También remover si aparece al inicio
    observacionesLimpias = observacionesLimpias.replace(/^Valor:\s*\$[\d,.]+\s*(diario|mensual|\/día|\/mes)?\s*-?\s*/gi, '');
    
    return observacionesLimpias || 'N/A';
}

// Función para filtrar arriendos activos
function filtrarArriendosActivos() {
    const input = document.getElementById("buscarInputActivos").value.toLowerCase();
    const tarjetas = document.querySelectorAll("#arriendosContainer .arriendo-card");

    tarjetas.forEach(tarjeta => {
        const texto = tarjeta.textContent.toLowerCase();
        const esVisible = texto.includes(input);
        tarjeta.style.display = esVisible ? "" : "none";
    });

    // Mostrar mensaje si no hay resultados
    const tarjetasVisibles = Array.from(tarjetas).filter(t => t.style.display !== "none");
    const container = document.getElementById('arriendosContainer');
    
    // Remover mensaje anterior si existe
    const mensajeAnterior = container.querySelector('.no-resultados-busqueda');
    if (mensajeAnterior) {
        mensajeAnterior.remove();
    }
    
    // Si no hay resultados y hay texto de búsqueda
    if (tarjetasVisibles.length === 0 && input.trim() !== "") {
        const mensaje = document.createElement('div');
        mensaje.className = 'no-resultados-busqueda';
        mensaje.innerHTML = '<p style="text-align: center; color: #666; padding: 20px; background: white; border-radius: 8px; margin: 20px 0;">No se encontraron arriendos que coincidan con la búsqueda.</p>';
        container.appendChild(mensaje);
    }
}

// Función para filtrar arriendos completados
function filtrarArriendosCompletados() {
    const input = document.getElementById("buscarInputCompletados").value.toLowerCase();
    const tarjetas = document.querySelectorAll("#arriendosCompletadosContainer .arriendo-card");

    tarjetas.forEach(tarjeta => {
        const texto = tarjeta.textContent.toLowerCase();
        const esVisible = texto.includes(input);
        tarjeta.style.display = esVisible ? "" : "none";
    });

    // Mostrar mensaje si no hay resultados
    const tarjetasVisibles = Array.from(tarjetas).filter(t => t.style.display !== "none");
    const container = document.getElementById('arriendosCompletadosContainer');
    
    // Remover mensaje anterior si existe
    const mensajeAnterior = container.querySelector('.no-resultados-busqueda');
    if (mensajeAnterior) {
        mensajeAnterior.remove();
    }
    
    // Si no hay resultados y hay texto de búsqueda
    if (tarjetasVisibles.length === 0 && input.trim() !== "") {
        const mensaje = document.createElement('div');
        mensaje.className = 'no-resultados-busqueda';
        mensaje.innerHTML = '<p style="text-align: center; color: #666; padding: 20px; background: white; border-radius: 8px; margin: 20px 0;">No se encontraron arriendos completados que coincidan con la búsqueda.</p>';
        container.appendChild(mensaje);
    }
}