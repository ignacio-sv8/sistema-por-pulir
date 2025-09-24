// Conexión a Supabase (reemplaza con tus datos si son diferentes)
const supabaseUrl = 'https://drlrjtloiopzwhqwsgqi.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRybHJqdGxvaW9wendocXdzZ3FpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM0NTAwMzksImV4cCI6MjA2OTAyNjAzOX0.7f1255DDCGnNuxIOPCsXnH6RoF30l3SkLvv6f2YLXNA';
const supabase = window.supabase.createClient(supabaseUrl, supabaseKey);

// Variables globales
let mantencionesGlobal = [];
let repuestosGlobal = [];

// 1. Cargar las mantenciones desde Supabase al iniciar la página
window.onload = function() {
  cargarMantenciones();
  cargarRepuestos();
};

// Funciones auxiliares para crear elementos informativos
function crearDivDescripcion() {
  const div = document.createElement('div');
  div.id = 'repuesto-descripcion';
  
  // Insertar después del select de repuestos
  const selectRepuesto = document.getElementById('select-repuesto');
  selectRepuesto.parentNode.insertBefore(div, selectRepuesto.nextSibling);
  
  return div;
}

function crearDivPrecio() {
  const div = document.createElement('div');
  div.id = 'repuesto-precio';
  
  // Insertar después del div de descripción
  const descripcionDiv = document.getElementById('repuesto-descripcion');
  if (descripcionDiv) {
    descripcionDiv.parentNode.insertBefore(div, descripcionDiv.nextSibling);
  } else {
    // Si no existe el div de descripción, insertarlo después del select
    const selectRepuesto = document.getElementById('select-repuesto');
    selectRepuesto.parentNode.insertBefore(div, selectRepuesto.nextSibling);
  }
  
  return div;
}

async function cargarMantenciones() {
  const tbody = document.getElementById('tbody-mantenciones');
  tbody.innerHTML = '<tr><td colspan="11">Cargando...</td></tr>';

  // Modificamos la consulta para hacer JOIN con herramientas y obtener el id_maquina
  const { data: mantenciones, error } = await supabase
    .from('mantenimientos')
    .select(`
      *,
      herramientas:herramienta_id (
        id_maquina,
        nombre
      )
    `)
    .order('fecha_programada', { ascending: false });

  if (error) {
    console.error("Error al cargar mantenciones:", error);
    tbody.innerHTML = `<tr><td colspan="11">Error al cargar mantenciones: ${error.message}</td></tr>`;
    return;
  }

  console.log('Mantenciones cargadas:', mantenciones);

  // Guardamos los datos en nuestra variable global
  mantencionesGlobal = mantenciones;

  if (mantenciones.length === 0) {
    tbody.innerHTML = '<tr><td colspan="11" class="no-mantenciones">No hay mantenciones registradas</td></tr>';
    return;
  }

  tbody.innerHTML = '';
  mantenciones.forEach(m => {
    const estadoClass = obtenerClaseEstado(m.estado);
    const prioridadClass = 'prioridad-' + m.prioridad.toLowerCase();

    const fila = document.createElement('tr');
    // Agregamos el ID de la máquina en la tabla
    fila.innerHTML = `
      <td>${m.id}</td>
      <td>${m.herramientas?.id_maquina || 'N/A'}</td>
      <td>${m.herramientas?.nombre || m.herramienta_serie || 'Desconocida'}</td>
      <td>${m.tipo_mantenimiento}</td>
      <td><span class="${prioridadClass}">${m.prioridad}</span></td>
      <td><span class="estado-badge ${estadoClass}">${m.estado}</span></td>
      <td>${m.tecnico}</td>
      <td>${m.fecha_programada}</td>
      <td>${Number(m.costo).toLocaleString('es-CL', { style: 'currency', currency: 'CLP' })}</td>
      <td>${m.ubicacion || ''}</td>
      <td>
        <button class="acciones-btn btn-editar" onclick="editarMantencion(${m.id})">Editar</button>
        <button class="acciones-btn btn-repuestos" onclick="gestionarRepuestos(${m.id})">Repuestos</button>
        ${m.estado !== 'Completada' ? 
          `<button class="acciones-btn btn-completar" onclick="completarMantencion(${m.id})">Completar</button>` :
          `<button class="acciones-btn btn-reabrir" onclick="reabrirMantencion(${m.id})">Reabrir</button>`}
        <button class="acciones-btn btn-eliminar" onclick="eliminarMantencion(${m.id})">Eliminar</button>
      </td>
    `;
    tbody.appendChild(fila);
  });
}

// Cargar repuestos disponibles
async function cargarRepuestos() {
  const { data: repuestos, error } = await supabase
    .from('repuestos')
    .select('*')
    .order('nombre');

  if (error) {
    console.error("Error al cargar repuestos:", error);
    return;
  }

  repuestosGlobal = repuestos;
}

// 2. Funciones de acciones (ahora usan el 'id' de la base de datos)

function editarMantencion(id) {
  // Buscamos la mantención en nuestro array global usando el 'id'
  const m = mantencionesGlobal.find(mant => mant.id === id);
  if (!m) return;

  // Llenamos el modal con todos los datos editables
  document.getElementById('edit-id').value = m.id;
  document.getElementById('edit-tipo').value = m.tipo_mantenimiento || '';
  document.getElementById('edit-tecnico').value = m.tecnico || '';
  document.getElementById('edit-fecha').value = m.fecha_programada || '';
  document.getElementById('edit-prioridad').value = m.prioridad || '';
  document.getElementById('edit-estado').value = m.estado || '';
  document.getElementById('edit-costo').value = m.costo || 0;
  document.getElementById('edit-ubicacion').value = m.ubicacion || '';
  document.getElementById('edit-observaciones').value = m.observaciones || '';

  document.getElementById('modalEditar').style.display = 'flex';
}

// Función mejorada para gestionar repuestos con descripción
async function gestionarRepuestos(mantencionId) {
  const mantencion = mantencionesGlobal.find(m => m.id === mantencionId);
  if (!mantencion) return;

  // Configurar el modal
  document.getElementById('repuestos-mantencion-id').value = mantencionId;
  document.getElementById('repuestos-mantencion-nombre').textContent = 
    `${mantencion.herramientas?.nombre || 'Desconocida'} - ID: ${mantencionId}`;

  // Cargar repuestos disponibles en el select con descripción
  const selectRepuesto = document.getElementById('select-repuesto');
  selectRepuesto.innerHTML = '<option value="">Seleccionar repuesto...</option>';
  
  repuestosGlobal.forEach(rep => {
    const option = document.createElement('option');
    option.value = rep.id;
    option.setAttribute('data-descripcion', rep.descripcion || 'Sin descripción disponible');
    option.setAttribute('data-precio', rep.precio || 0);
    
    // Texto del option con más información
    const stockText = rep.stock === 0 ? ' (AGOTADO)' : ` (Stock: ${rep.stock})`;
    option.textContent = `${rep.codigo} - ${rep.nombre}${stockText}`;
    option.disabled = rep.stock === 0;
    selectRepuesto.appendChild(option);
  });

  // Limpiar divs informativos anteriores si existen
  const descripcionDiv = document.getElementById('repuesto-descripcion');
  const precioDiv = document.getElementById('repuesto-precio');
  if (descripcionDiv) descripcionDiv.innerHTML = '';
  if (precioDiv) precioDiv.innerHTML = '';

  // Agregar event listener para mostrar descripción cuando se selecciona un repuesto
  selectRepuesto.onchange = function() {
    const descripcionDiv = document.getElementById('repuesto-descripcion') || crearDivDescripcion();
    const precioDiv = document.getElementById('repuesto-precio') || crearDivPrecio();
    
    if (this.value) {
      const selectedOption = this.options[this.selectedIndex];
      const descripcion = selectedOption.getAttribute('data-descripcion');
      const precio = selectedOption.getAttribute('data-precio');
      
      descripcionDiv.innerHTML = `
        <div style="
          background: #e7f3ff; 
          padding: 10px; 
          border-radius: 5px; 
          border-left: 4px solid #007bff;
          margin: 10px 0;
        ">
          <strong>📝 Descripción:</strong><br>
          <span style="color: #495057;">${descripcion}</span>
        </div>
      `;
      
      precioDiv.innerHTML = `
        <div style="
          background: #e8f5e8; 
          padding: 8px; 
          border-radius: 5px; 
          border-left: 4px solid #28a745;
          margin: 5px 0;
          text-align: center;
        ">
          <strong>💰 Precio unitario: $${Number(precio).toLocaleString('es-CL')}</strong>
        </div>
      `;
    } else {
      descripcionDiv.innerHTML = '';
      precioDiv.innerHTML = '';
    }
  };

  // Cargar repuestos ya usados en esta mantención
  await cargarRepuestosUsados(mantencionId);

  document.getElementById('modalRepuestos').style.display = 'flex';
}

// Función para eliminar repuesto de una mantención
async function eliminarRepuestoDeMantencion(mantencionId, repuestoId, cantidadUsada) {
  if (!confirm('¿Estás seguro de eliminar este repuesto de la mantención?')) {
    return;
  }

  try {
    // 1. Eliminar el registro de mantencion_repuestos
    const { error: eliminarError } = await supabase
      .from('mantencion_repuestos')
      .delete()
      .eq('mantencion_id', mantencionId)
      .eq('repuesto_id', repuestoId);

    if (eliminarError) {
      console.error("Error al eliminar repuesto:", eliminarError);
      alert('Error al eliminar repuesto de la mantención.');
      return;
    }

    // 2. Devolver stock al repuesto
    const repuesto = repuestosGlobal.find(r => r.id == repuestoId);
    if (repuesto) {
      const nuevoStock = repuesto.stock + cantidadUsada;
      
      const { error: stockError } = await supabase
        .from('repuestos')
        .update({ stock: nuevoStock })
        .eq('id', repuestoId);

      if (stockError) {
        console.error("Error al actualizar stock:", stockError);
        alert('Repuesto eliminado pero no se pudo devolver el stock.');
      } else {
        // Actualizar datos globales
        repuesto.stock = nuevoStock;
      }

      // 3. Registrar movimiento de entrada (devolución)
      const { error: movimientoError } = await supabase
        .from('movimientos_stock')
        .insert({
          repuesto_id: repuestoId,
          tipo: 'entrada',
          cantidad: cantidadUsada,
          motivo: `Devolución por eliminación de mantención ID: ${mantencionId}`
        });

      if (movimientoError) {
        console.error("Error al registrar movimiento:", movimientoError);
      }
    }

    // Recargar la tabla de repuestos usados
    await cargarRepuestosUsados(mantencionId);
    
    alert('Repuesto eliminado exitosamente y stock devuelto.');

  } catch (error) {
    console.error("Error inesperado:", error);
    alert('Error inesperado al eliminar repuesto.');
  }
}

async function agregarRepuestoAMantencion() {
  const mantencionId = document.getElementById('repuestos-mantencion-id').value;
  const repuestoId = document.getElementById('select-repuesto').value;
  const cantidad = parseInt(document.getElementById('cantidad-repuesto').value);

  if (!repuestoId || !cantidad || cantidad <= 0) {
    alert('Por favor, selecciona un repuesto y una cantidad válida.');
    return;
  }

  // Verificar stock disponible
  const repuesto = repuestosGlobal.find(r => r.id == repuestoId);
  if (!repuesto) {
    alert('Repuesto no encontrado.');
    return;
  }

  if (cantidad > repuesto.stock) {
    alert(`Stock insuficiente. Solo hay ${repuesto.stock} unidades disponibles.`);
    return;
  }

  // Mostrar confirmación con detalles del repuesto
  const costoTotal = cantidad * (repuesto.precio || 0);
  const confirmMessage = `¿Confirmar uso del repuesto?

📦 Repuesto: ${repuesto.nombre}
🔢 Código: ${repuesto.codigo}
📝 Descripción: ${repuesto.descripcion || 'Sin descripción'}
📊 Cantidad a usar: ${cantidad}
💰 Precio unitario: $${Number(repuesto.precio || 0).toLocaleString('es-CL')}
💰 Costo total: $${costoTotal.toLocaleString('es-CL')}
📦 Stock restante: ${repuesto.stock - cantidad}`;

  if (!confirm(confirmMessage)) {
    return;
  }

  try {
    // 1. Registrar el uso del repuesto en la mantención
    const { error: mantencionRepuestoError } = await supabase
      .from('mantencion_repuestos')
      .insert({
        mantencion_id: mantencionId,
        repuesto_id: repuestoId,
        cantidad_usada: cantidad
      });

    if (mantencionRepuestoError) {
      console.error("Error al registrar repuesto en mantención:", mantencionRepuestoError);
      alert('Error al agregar repuesto a la mantención.');
      return;
    }

    // 2. Actualizar stock del repuesto
    const nuevoStock = repuesto.stock - cantidad;
    const { error: stockError } = await supabase
      .from('repuestos')
      .update({ stock: nuevoStock })
      .eq('id', repuestoId);

    if (stockError) {
      console.error("Error al actualizar stock:", stockError);
      alert('Error al actualizar el stock.');
      return;
    }

    // 3. Registrar movimiento de stock
    const { error: movimientoError } = await supabase
      .from('movimientos_stock')
      .insert({
        repuesto_id: repuestoId,
        tipo: 'salida',
        cantidad: cantidad,
        motivo: `Usado en mantención ID: ${mantencionId} - ${repuesto.nombre}`
      });

    if (movimientoError) {
      console.error("Error al registrar movimiento:", movimientoError);
    }

    // Actualizar datos globales
    repuesto.stock = nuevoStock;

    // Recargar repuestos usados y select
    await cargarRepuestosUsados(mantencionId);
    
    // Actualizar select de repuestos con nuevo stock
    const selectRepuesto = document.getElementById('select-repuesto');
    selectRepuesto.innerHTML = '<option value="">Seleccionar repuesto...</option>';
    repuestosGlobal.forEach(rep => {
      const option = document.createElement('option');
      option.value = rep.id;
      option.setAttribute('data-descripcion', rep.descripcion || 'Sin descripción disponible');
      option.setAttribute('data-precio', rep.precio || 0);
      
      const stockText = rep.stock === 0 ? ' (AGOTADO)' : ` (Stock: ${rep.stock})`;
      option.textContent = `${rep.codigo} - ${rep.nombre}${stockText}`;
      option.disabled = rep.stock === 0;
      selectRepuesto.appendChild(option);
    });

    // Limpiar campos y divs informativos
    document.getElementById('select-repuesto').value = '';
    document.getElementById('cantidad-repuesto').value = '';
    
    // Limpiar divs de información solo si existen
    const descripcionDiv = document.getElementById('repuesto-descripcion');
    const precioDiv = document.getElementById('repuesto-precio');
    if (descripcionDiv) descripcionDiv.innerHTML = '';
    if (precioDiv) precioDiv.innerHTML = '';

    alert(`✅ Repuesto agregado exitosamente!

📦 ${repuesto.nombre}
💰 Costo: $${costoTotal.toLocaleString('es-CL')}
📦 Nuevo stock: ${nuevoStock}`);

  } catch (error) {
    console.error("Error inesperado:", error);
    alert('Error inesperado al agregar repuesto.');
  }
}

function cerrarModal() {
  document.getElementById('modalEditar').style.display = 'none';
}

function cerrarModalRepuestos() {
  document.getElementById('modalRepuestos').style.display = 'none';
  
  // Limpiar divs informativos al cerrar
  const descripcionDiv = document.getElementById('repuesto-descripcion');
  const precioDiv = document.getElementById('repuesto-precio');
  if (descripcionDiv) descripcionDiv.innerHTML = '';
  if (precioDiv) precioDiv.innerHTML = '';
}

async function guardarEdicion() {
  const id = document.getElementById('edit-id').value;
  
  // Validaciones básicas
  const tecnico = document.getElementById('edit-tecnico').value.trim();
  const fecha = document.getElementById('edit-fecha').value;
  const costo = parseFloat(document.getElementById('edit-costo').value) || 0;
  
  if (!tecnico) {
    alert('El campo Técnico es obligatorio.');
    return;
  }
  
  if (!fecha) {
    alert('La fecha programada es obligatoria.');
    return;
  }

  const datosActualizados = {
    tipo_mantenimiento: document.getElementById('edit-tipo').value,
    tecnico: tecnico,
    fecha_programada: fecha,
    prioridad: document.getElementById('edit-prioridad').value,
    estado: document.getElementById('edit-estado').value,
    costo: costo,
    ubicacion: document.getElementById('edit-ubicacion').value.trim(),
    observaciones: document.getElementById('edit-observaciones').value.trim()
  };

  console.log('Datos a actualizar:', datosActualizados);

  const { error } = await supabase
    .from('mantenimientos')
    .update(datosActualizados)
    .eq('id', id);

  if (error) {
    console.error("Error al guardar edición:", error);
    alert('Error al guardar los cambios: ' + error.message);
  } else {
    alert('Mantención actualizada exitosamente.');
    cerrarModal();
    cargarMantenciones(); // Recargamos la tabla para ver los cambios
  }
}

// Función modificada para completar mantención y guardar en historial
async function completarMantencion(id) {
  if (!confirm('¿Desea marcar esta mantención como completada?')) return;
  
  // Buscamos la mantención para obtener todos los datos
  const mantencion = mantencionesGlobal.find(m => m.id === id);
  if (!mantencion) return;

  const fechaFin = new Date().toISOString().split('T')[0];
  
  try {
    // 1. Actualizamos la tabla de mantenciones
    const { error: mantencionError } = await supabase
      .from('mantenimientos')
      .update({ 
        estado: 'Completada', 
        fecha_fin: fechaFin 
      })
      .eq('id', id);

    if (mantencionError) {
      console.error("Error al completar:", mantencionError);
      alert('Error al completar la mantención.');
      return;
    }

    // 2. Guardar en historial de mantenciones
    const historialData = {
      herramienta_id: mantencion.herramienta_id,
      herramienta_serie: mantencion.herramienta_serie,
      id_maquina: mantencion.herramientas?.id_maquina || null,
      nombre_herramienta: mantencion.herramientas?.nombre || null,
      tipo_mantenimiento: mantencion.tipo_mantenimiento,
      estado: 'Completada',
      tecnico: mantencion.tecnico,
      prioridad: mantencion.prioridad,
      fecha_inicio: mantencion.fecha_inicio || mantencion.fecha_programada,
      fecha_fin: fechaFin,
      fecha_programada: mantencion.fecha_programada,
      costo: mantencion.costo || 0,
      ubicacion: mantencion.ubicacion,
      observaciones: mantencion.observaciones || `Mantención completada el ${fechaFin}`
    };

    const { error: historialError } = await supabase
      .from('historial_mantenciones')
      .insert(historialData);

    if (historialError) {
      console.error("Error al guardar historial:", historialError);
      // No frenamos el proceso, solo alertamos
      console.warn('La mantención se completó pero no se pudo guardar en el historial');
    }
    
    // 3. Actualizamos la tabla de herramientas
    const { error: herramientaError } = await supabase
      .from('herramientas')
      .update({ estado: 'Disponible' })
      .eq('id', mantencion.herramienta_id);

    if (herramientaError) {
      console.error("Error al actualizar herramienta:", herramientaError);
    }

    alert('Mantención completada exitosamente y guardada en el historial.');
    cargarMantenciones(); // Recargamos la tabla
    
  } catch (error) {
    console.error("Error inesperado:", error);
    alert('Error inesperado al completar la mantención.');
  }
}

async function reabrirMantencion(id) {
  if (!confirm('¿Desea reabrir esta mantención?')) return;

  const mantencion = mantencionesGlobal.find(m => m.id === id);
  if (!mantencion) return;

  // Actualiza la mantención
  await supabase
    .from('mantenimientos')
    .update({ estado: 'En proceso', fecha_fin: null })
    .eq('id', id);

  // Actualiza la herramienta
  await supabase
    .from('herramientas')
    .update({ estado: 'En Mantención' })
    .eq('id', mantencion.herramienta_id);

  alert('Mantención reabierta.');
  cargarMantenciones();
}

async function eliminarMantencion(id) {
  if (!confirm('¿Está seguro de eliminar esta mantención?')) return;

  const mantencion = mantencionesGlobal.find(m => m.id === id);
  if (!mantencion) return;

  // Elimina el registro de la tabla de mantenciones
  const { error } = await supabase
    .from('mantenimientos')
    .delete()
    .eq('id', id);

  if (error) {
    console.error("Error al eliminar:", error);
    alert('Error al eliminar la mantención.');
  } else {
    // Opcional: poner la herramienta como 'Disponible' otra vez
    await supabase
      .from('herramientas')
      .update({ estado: 'Disponible' })
      .eq('id', mantencion.herramienta_id);
      
    alert('Mantención eliminada.');
    cargarMantenciones();
  }
}

// La función de filtrar sigue funcionando igual, no necesita cambios
function filtrarTabla() {
  const input = document.getElementById('buscarInput');
  const filter = input.value.toLowerCase();
  const filas = document.getElementById('tbody-mantenciones').getElementsByTagName('tr');

  for (let i = 0; i < filas.length; i++) {
    const textoFila = filas[i].textContent.toLowerCase();
    filas[i].style.display = textoFila.includes(filter) ? '' : 'none';
  }
}

// Función para convertir estado a clase CSS
function obtenerClaseEstado(estado) {
  // Reemplazar espacios, tildes y caracteres especiales
  return 'estado-' + estado
    .toLowerCase()
    .replace(/ /g, '-')
    .replace(/ó/g, 'o')
    .replace(/ú/g, 'u')
    .replace(/í/g, 'i')
    .replace(/á/g, 'a')
    .replace(/é/g, 'e')
    .replace(/ñ/g, 'n');
}

// Función mejorada para cargar repuestos usados con descripción y botón eliminar
async function cargarRepuestosUsados(mantencionId) {
  const { data: repuestosUsados, error } = await supabase
    .from('mantencion_repuestos')
    .select(`
      *,
      repuestos:repuesto_id (
        codigo,
        nombre,
        descripcion,
        precio
      )
    `)
    .eq('mantencion_id', mantencionId);

  if (error) {
    console.error("Error al cargar repuestos usados:", error);
    return;
  }

  const tbody = document.getElementById('tbody-repuestos-usados');
  tbody.innerHTML = '';

  if (repuestosUsados.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7">No se han usado repuestos en esta mantención</td></tr>';
    return;
  }

  // Actualizar encabezados de la tabla si es necesario
  const thead = document.querySelector('#tabla-repuestos-usados thead tr');
  if (thead) {
    thead.innerHTML = `
      <th>Código</th>
      <th>Nombre</th>
      <th>Descripción</th>
      <th>Cantidad</th>
      <th>Precio Unit.</th>
      <th>Total</th>
      <th>Acciones</th>
    `;
  }

  let costoTotalRepuestos = 0;

  repuestosUsados.forEach(ru => {
    const fila = document.createElement('tr');
    const costoTotal = ru.cantidad_usada * (ru.repuestos?.precio || 0);
    costoTotalRepuestos += costoTotal;
    
    fila.innerHTML = `
      <td><strong>${ru.repuestos?.codigo || 'N/A'}</strong></td>
      <td>${ru.repuestos?.nombre || 'Desconocido'}</td>
      <td style="font-size: 0.9em; color: #666; max-width: 200px; word-wrap: break-word;">
        ${ru.repuestos?.descripcion || 'Sin descripción'}
      </td>
      <td style="text-align: center;"><strong>${ru.cantidad_usada}</strong></td>
      <td style="text-align: right;">$${Number(ru.repuestos?.precio || 0).toLocaleString('es-CL')}</td>
      <td style="text-align: right;"><strong>$${costoTotal.toLocaleString('es-CL')}</strong></td>
      <td style="text-align: center;">
        <button class="btn btn-danger btn-small" 
                onclick="eliminarRepuestoDeMantencion(${mantencionId}, ${ru.repuesto_id}, ${ru.cantidad_usada})"
                style="background-color: #dc3545; color: white; border: none; padding: 4px 8px; border-radius: 3px; cursor: pointer; font-size: 11px;">
          🗑️ Eliminar
        </button>
      </td>
    `;
    tbody.appendChild(fila);
  });

  // Agregar fila de total
  const filaTotalExistente = document.getElementById('fila-total-repuestos');
  if (filaTotalExistente) {
    filaTotalExistente.remove();
  }

  const filaTotal = document.createElement('tr');
  filaTotal.id = 'fila-total-repuestos';
  filaTotal.style.backgroundColor = '#f8f9fa';
  filaTotal.style.fontWeight = 'bold';
  filaTotal.innerHTML = `
    <td colspan="6" style="text-align: right; padding: 12px;">
      💰 TOTAL REPUESTOS:
    </td>
    <td style="text-align: right; padding: 12px; color: #28a745;">
      <strong>${costoTotalRepuestos.toLocaleString('es-CL')}</strong>
    </td>
  `;
  tbody.appendChild(filaTotal);
}