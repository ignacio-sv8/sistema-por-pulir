// Configuración de Supabase
    const SUPABASE_URL = 'https://drlrjtloiopzwhqwsgqi.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRybHJqdGxvaW9wendocXdzZ3FpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM0NTAwMzksImV4cCI6MjA2OTAyNjAzOX0.7f1255DDCGnNuxIOPCsXnH6RoF30l3SkLvv6f2YLXNA';

    // Inicializar cliente de Supabase
    const { createClient } = supabase;
    const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

    let herramientaSeleccionada = null;
    let herramientasDisponibles = [];

    window.onload = function() {
        generarIdArriendo();
        cargarHerramientasDisponibles();
        verificarHerramientaPreseleccionada();
        actualizarPreviewValor();
    };

    // Función para actualizar el preview del valor
    function actualizarPreviewValor() {
        const valor = document.getElementById('valorArriendo').value;
        const tipoArriendo = document.querySelector('input[name="tipoArriendo"]:checked').value;
        const previewDiv = document.getElementById('valorPreview');
        
        if (valor && valor > 0) {
            const valorFormateado = formatearValor(parseFloat(valor));
            previewDiv.textContent = `${valorFormateado} ${tipoArriendo === 'mensual' ? 'por mes' : 'por día'}`;
        } else {
            previewDiv.textContent = '';
        }
    }

    // Generar ID de arriendo basado en la base de datos
    async function generarIdArriendo() {
        try {
            const { data: arriendos, error } = await supabaseClient
                .from('arriendos')
                .select('id')
                .order('id', { ascending: false })
                .limit(1);

            if (error) {
                console.error('Error getting last arriendo:', error);
            }

            const ultimoId = arriendos && arriendos.length > 0 ? arriendos[0].id : 0;
            const nuevoId = 'ARR' + String(ultimoId + 1).padStart(4, '0');
            document.getElementById('idArriendo').value = nuevoId;
        } catch (error) {
            console.error('Error generating ID:', error);
            // Fallback: usar timestamp
            const fallbackId = 'ARR' + Date.now().toString().slice(-4);
            document.getElementById('idArriendo').value = fallbackId;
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
                mostrarAlerta('Error al cargar herramientas disponibles', 'error');
                return;
            }

            herramientasDisponibles = herramientas || [];
            
            const select = document.getElementById('herramientaSelect');
            select.innerHTML = '<option value="">-- Seleccione una herramienta --</option>';
            
            herramientasDisponibles.forEach((h, index) => {
                const option = document.createElement('option');
                option.value = index;
                option.textContent = `${h.id_maquina} - ${h.nombre} - ${h.marca} ${h.modelo} (Serie: ${h.serie})`;
                select.appendChild(option);
            });
        } catch (error) {
            console.error('Unexpected error loading tools:', error);
            mostrarAlerta('Error inesperado al cargar herramientas', 'error');
        }
    }

    // Verificar herramienta preseleccionada desde sessionStorage
    function verificarHerramientaPreseleccionada() {
        const herramientaPreseleccionada = sessionStorage.getItem('herramientaArriendo');
        
        if (herramientaPreseleccionada) {
            // Herramienta viene preseleccionada desde el inventario
            herramientaSeleccionada = JSON.parse(herramientaPreseleccionada);
            mostrarHerramientaSeleccionada();
            sessionStorage.removeItem('herramientaArriendo');
        } else {
            // Acceso normal desde el panel de control - mostrar selector
            document.getElementById('seleccionHerramienta').style.display = 'block';
            document.getElementById('herramientaContainer').style.display = 'none';
        }
    }

    function mostrarInfoHerramienta() {
        const selectIndex = document.getElementById('herramientaSelect').value;
        if (selectIndex !== '') {
            herramientaSeleccionada = herramientasDisponibles[selectIndex];
            mostrarHerramientaSeleccionada();
        }
    }

    function mostrarHerramientaSeleccionada() {
        if (!herramientaSeleccionada) return;

        const container = document.getElementById('herramientaContainer');
        const info = document.getElementById('herramientaInfo');
        const seleccion = document.getElementById('seleccionHerramienta');

        info.innerHTML = `
            <div><strong>ID Máquina:</strong> ${herramientaSeleccionada.id_maquina || herramientaSeleccionada.id}</div>
            <div><strong>Nombre:</strong> ${herramientaSeleccionada.nombre}</div>
            <div><strong>Serie:</strong> ${herramientaSeleccionada.serie}</div>
            <div><strong>Marca:</strong> ${herramientaSeleccionada.marca}</div>
            <div><strong>Modelo:</strong> ${herramientaSeleccionada.modelo}</div>
            <div><strong>Tipo:</strong> ${herramientaSeleccionada.tipo}</div>
            <div><strong>Categoría:</strong> ${herramientaSeleccionada.categoria}</div>
            <div><strong>Peso:</strong> ${herramientaSeleccionada.peso} kg</div>
        `;

        container.style.display = 'block';
        seleccion.style.display = 'none';
    }

    function cambiarHerramienta() {
        const container = document.getElementById('herramientaContainer');
        const seleccion = document.getElementById('seleccionHerramienta');
        
        container.style.display = 'none';
        seleccion.style.display = 'block';
        herramientaSeleccionada = null;
        document.getElementById('herramientaSelect').value = '';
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

    // Función para formatear valor como moneda chilena
    function formatearValor(valor) {
        return new Intl.NumberFormat('es-CL', {
            style: 'currency',
            currency: 'CLP',
            minimumFractionDigits: 0
        }).format(valor);
    }

    // Registrar arriendo en Supabase
    async function registrarArriendo() {
        // Validar herramienta seleccionada
        if (!herramientaSeleccionada) {
            mostrarAlerta('Debe seleccionar una herramienta', 'error');
            return;
        }

        // Validar valor de arriendo
        const valorArriendo = parseFloat(document.getElementById('valorArriendo').value);
        if (!valorArriendo || valorArriendo <= 0) {
            mostrarAlerta('Debe ingresar un valor de arriendo válido', 'error');
            return;
        }

        // Validar administrador
        const administrador = document.getElementById('administrador').value.trim();
        if (!administrador) {
            mostrarAlerta('Debe ingresar el nombre del administrador responsable', 'error');
            return;
        }

        // Obtener tipo de arriendo
        const tipoArriendo = document.querySelector('input[name="tipoArriendo"]:checked').value;

        try {
            // Datos del arriendo
            const arriendoData = {
                id_arriendo: document.getElementById('idArriendo').value,
                nombre_empresa: document.getElementById('nombreEmpresa').value,
                rut_empresa: document.getElementById('rutEmpresa').value,
                fecha_inicio: document.getElementById('fechaInicio').value,
                responsable_entrega: document.getElementById('responsableEntrega').value,
                direccion_entrega: document.getElementById('direccionEntrega').value,
                administrador: administrador, // Nuevo campo agregado
                valor_arriendo: valorArriendo,
                tipo_arriendo: tipoArriendo,
                numero_guia_entrega: document.getElementById('numeroGuia').value,
                foto_guia_entrega: document.getElementById('previewGuia').src || null,
                herramienta_id: herramientaSeleccionada.id,
                herramienta_serie: herramientaSeleccionada.serie,
                herramienta_nombre: herramientaSeleccionada.nombre,
                herramienta_marca: herramientaSeleccionada.marca,
                herramienta_modelo: herramientaSeleccionada.modelo,
                estado: 'Activo',
                observaciones_entrega: `Entrega inicial de herramienta ID: ${herramientaSeleccionada.id_maquina || herramientaSeleccionada.id} - Valor: ${formatearValor(valorArriendo)} ${tipoArriendo === 'mensual' ? 'mensual' : 'diario'} - Admin: ${administrador}`
            };

            // Insertar arriendo
            const { data: arriendoInsertado, error: arriendoError } = await supabaseClient
                .from('arriendos')
                .insert(arriendoData)
                .select()
                .single();

            if (arriendoError) {
                console.error('Error inserting arriendo:', arriendoError);
                mostrarAlerta('Error al registrar arriendo: ' + arriendoError.message, 'error');
                return;
            }

            // Agregar entrada al historial
            const historialData = {
                arriendo_id: arriendoInsertado.id,
                fecha: document.getElementById('fechaInicio').value,
                tipo: 'Entrega Inicial',
                herramienta_id: herramientaSeleccionada.id,
                herramienta_serie: herramientaSeleccionada.serie,
                herramienta_nombre: herramientaSeleccionada.nombre,
                herramienta_marca: herramientaSeleccionada.marca,
                herramienta_modelo: herramientaSeleccionada.modelo,
                numero_guia: document.getElementById('numeroGuia').value,
                foto_guia: document.getElementById('previewGuia').src || null,
                valor_arriendo: valorArriendo,
                observaciones: `Entrega inicial de herramienta ID: ${herramientaSeleccionada.id_maquina || herramientaSeleccionada.id} - Valor: ${formatearValor(valorArriendo)} ${tipoArriendo === 'mensual' ? 'mensual' : 'diario'} - Admin: ${administrador}`
            };

            const { error: historialError } = await supabaseClient
                .from('historial_arriendos')
                .insert(historialData);

            if (historialError) {
                console.error('Error inserting history:', historialError);
                // No fallar completamente, solo advertir
                console.warn('No se pudo agregar al historial, pero el arriendo se registró');
            }

            // Actualizar estado de la herramienta
            const { error: updateError } = await supabaseClient
                .from('herramientas')
                .update({ estado: 'Arriendo' })
                .eq('id', herramientaSeleccionada.id);

            if (updateError) {
                console.error('Error updating tool status:', updateError);
                mostrarAlerta('Arriendo registrado pero error al actualizar herramienta', 'error');
                return;
            }

            mostrarAlerta(`Arriendo ${tipoArriendo} registrado exitosamente por ${formatearValor(valorArriendo)} - Admin: ${administrador}`, 'success');
            
            // Limpiar formulario después de 2 segundos
            setTimeout(() => {
                limpiarFormulario();
            }, 2000);

        } catch (error) {
            console.error('Unexpected error:', error);
            mostrarAlerta('Error inesperado al registrar arriendo', 'error');
        }
    }

    // Limpiar formulario
    function limpiarFormulario() {
        document.getElementById('formArriendo').reset();
        document.getElementById('tipoMensual').checked = true; // Resetear a mensual por defecto
        generarIdArriendo();
        document.getElementById('herramientaContainer').style.display = 'none';
        document.getElementById('seleccionHerramienta').style.display = 'block';
        document.getElementById('previewGuia').style.display = 'none';
        document.getElementById('valorPreview').textContent = '';
        herramientaSeleccionada = null;
        cargarHerramientasDisponibles();
    }

    // Formatear valor mientras se escribe
    document.getElementById('valorArriendo').addEventListener('input', function() {
        const valor = this.value.replace(/\D/g, ''); // Solo números
        if (valor) {
            const formatted = new Intl.NumberFormat('es-CL').format(valor);
            // Actualizar placeholder con formato
            this.setAttribute('title', `Valor: $${formatted}`);
        }
    });
