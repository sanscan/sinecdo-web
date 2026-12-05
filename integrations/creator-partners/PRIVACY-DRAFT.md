# Aviso específico Creator Partners — borrador CP-2026-12-05.1

**Estado: borrador para validación.** No habilitar la captación hasta completar la revisión legal, aprobar la regla operativa de conservación y verificar el circuito de derechos y las pruebas E2E. Este texto no constituye dictamen jurídico.

## Responsable y domicilio
El responsable de la base de datos de postulaciones de Creator Partners es **Sinecdo**. Domicilio informado por el titular: **Marmol 3250, Buenos Aires, Argentina**. Este domicilio se incorpora en el aviso de privacidad; no se agrega a la Home ni al copy comercial.

Canal para consultas de privacidad y ejercicio de derechos: diagnostico@sinecdo.com. Contacto operativo de Creator Partners: partners@sinecdo.com.

## Finalidad
Registrar y evaluar una postulación voluntaria a Sinecdo Creator Partners, comprender la especialidad del creador y las necesidades de su comunidad, revisar el encaje de una posible colaboración, reconsiderar futuras oportunidades de colaboración y contactar al interesado en relación con esa postulación. Reconsiderar no autoriza un contacto futuro indiscriminado. La postulación no constituye aceptación, contrato ni garantía de ingresos. Postularse no suscribe a newsletters ni campañas de marketing.

## Datos tratados y carácter de los campos
El formulario solicita nombre y apellido, email, país, identificador de Instagram, especialidad, respuestas sobre necesidades de la comunidad, situación del producto digital y disposición a validarlo y promocionarlo. El sitio web y otros canales son opcionales. Los campos marcados como obligatorios son necesarios para evaluar la postulación; si no se completan, Sinecdo no podrá evaluarla. El formulario muestra por separado la aceptación del tratamiento para evaluar la postulación y reconsiderar futuras oportunidades de colaboración, y la autorización de contacto para darle seguimiento; ambas casillas son obligatorias en la implementación actual. No solicitar contraseñas ni datos personales de terceros.

## Proveedores, almacenamiento y seguridad
La operación utiliza Hostinger para infraestructura web y correo, y Google Apps Script y Google Sheets para el registro interno, CRM y notificaciones. El acceso se limita a operadores autorizados. No se envían datos personales ni texto libre a Google Analytics 4. Se aplican controles de acceso, minimización, deduplicación y protección contra abuso; ningún sistema conectado a Internet puede garantizar riesgo cero.

## Conservación
Conservamos la información mientras resulte necesaria para evaluar y dar seguimiento a las postulaciones, reconsiderar futuras oportunidades de colaboración, gestionar relaciones activas o cumplir obligaciones aplicables. Revisamos periódicamente la pertinencia de los registros y atendemos las solicitudes relacionadas con los derechos de sus titulares.

**Regla operativa propuesta, pendiente de aprobación:** Sinecdo designará a la persona responsable de una revisión manual anual de la pertinencia de los registros. No se programará la eliminación automática por antigüedad. Durante la revisión se documentará por qué el registro sigue siendo necesario para alguna de las finalidades informadas; si no persiste esa necesidad, se atenderá la supresión, salvo obligaciones aplicables. Se respetarán los pedidos de derechos y el retiro de permisos de contacto; no se enviarán campañas por el hecho de conservar el registro.

## Derechos
La persona titular puede solicitar acceso, rectificación, actualización o supresión de sus datos y retirar el permiso de contacto. Las solicitudes se reciben en diagnostico@sinecdo.com y se validan para evitar revelar información a terceros. Conforme a la Ley 25.326, las solicitudes de acceso deben responderse dentro de diez (10) días corridos y las de rectificación, actualización o supresión dentro de cinco (5) días hábiles. También puede presentarse un reclamo ante la Agencia de Acceso a la Información Pública (AAIP): https://www.argentina.gob.ar/aaip/datospersonales/derechos.

## Pendiente antes de activar
1. Revisión legal final de la identificación del responsable, domicilio, texto y consentimientos.
2. Aprobar la regla operativa de revisión de pertinencia, designar a la persona responsable y verificar el circuito de derechos, incluidos registros vinculados y avisos.
3. Verificar Apps Script QA, registro atómico, deduplicación, outbox y recepción de correos.
4. Crear la configuración privada de producción fuera de public_html, con permisos restrictivos.
5. Ejecutar prueba E2E sintética autorizada con lectura de CRM y comprobación de notificación.
6. Sólo después de aprobar estos puntos, habilitar flags, navegación e indexación.

Versión de consentimiento para el formulario, PHP, Apps Script, configuración y QA: `CP-2026-12-05.1`.
