/**
 * SQL SERVER T-SQL SCRIPT GENERATOR & DDL DEFINITIONS
 * Fiel reflejo del diagrama relacional provisto por el usuario
 */

const SQL_SERVER_SCRIPT = `-- =====================================================================
-- SISTEMA INTEGRAL DE GESTION Y CAJA DE TALLER DE MOTOS (MOTOPRO)
-- Script DDL para Microsoft SQL Server (2019 / 2022 / Azure SQL)
-- Generado fielmente a partir del diagrama relacional de base de datos
-- =====================================================================

IF NOT EXISTS (SELECT * FROM sys.databases WHERE name = 'PRACTICASO2')
BEGIN
    CREATE DATABASE PRACTICASO2;
END
GO

USE PRACTICASO2;
GO

-- ---------------------------------------------------------------------
-- 1. TABLA: Rol
-- ---------------------------------------------------------------------
IF OBJECT_ID('dbo.Rol', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Rol (
        id_rol INT IDENTITY(1,1) NOT NULL,
        descripcion VARCHAR(50) NOT NULL,
        CONSTRAINT PK_Rol PRIMARY KEY CLUSTERED (id_rol)
    );
END
GO

-- ---------------------------------------------------------------------
-- 2. TABLA: Empleado
-- ---------------------------------------------------------------------
IF OBJECT_ID('dbo.Empleado', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Empleado (
        id_empleado INT IDENTITY(1,1) NOT NULL,
        id_rol INT NOT NULL,
        nombre VARCHAR(100) NOT NULL,
        apellidos VARCHAR(100) NOT NULL,
        estado_seguro VARCHAR(50) NOT NULL CONSTRAINT DF_Empleado_Seguro DEFAULT 'Activo SCTR',
        CONSTRAINT PK_Empleado PRIMARY KEY CLUSTERED (id_empleado),
        CONSTRAINT FK_Empleado_Rol FOREIGN KEY (id_rol) REFERENCES dbo.Rol(id_rol)
    );
END
GO

-- ---------------------------------------------------------------------
-- 3. TABLA: Usuario
-- ---------------------------------------------------------------------
IF OBJECT_ID('dbo.Usuario', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Usuario (
        id_usuario INT IDENTITY(1,1) NOT NULL,
        id_empleado INT NOT NULL,
        nombre_usuario VARCHAR(50) NOT NULL,
        contrasena VARCHAR(255) NOT NULL,
        CONSTRAINT PK_Usuario PRIMARY KEY CLUSTERED (id_usuario),
        CONSTRAINT UQ_Usuario_Nombre UNIQUE (nombre_usuario),
        CONSTRAINT FK_Usuario_Empleado FOREIGN KEY (id_empleado) REFERENCES dbo.Empleado(id_empleado)
    );
END
GO

-- ---------------------------------------------------------------------
-- 4. TABLA: Cliente
-- ---------------------------------------------------------------------
IF OBJECT_ID('dbo.Cliente', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Cliente (
        id_cliente INT IDENTITY(1,1) NOT NULL,
        placa VARCHAR(15) NOT NULL,
        nombre VARCHAR(100) NOT NULL,
        apellidos VARCHAR(100) NOT NULL,
        dni VARCHAR(15) NOT NULL,
        telefono VARCHAR(20) NOT NULL,
        CONSTRAINT PK_Cliente PRIMARY KEY CLUSTERED (id_cliente)
    );
    CREATE NONCLUSTERED INDEX IX_Cliente_Placa ON dbo.Cliente(placa);
    CREATE NONCLUSTERED INDEX IX_Cliente_Dni ON dbo.Cliente(dni);
END
GO

-- ---------------------------------------------------------------------
-- 5. TABLA: TipoMovimiento
-- ---------------------------------------------------------------------
IF OBJECT_ID('dbo.TipoMovimiento', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.TipoMovimiento (
        id_tipo_movimiento INT IDENTITY(1,1) NOT NULL,
        descripcion VARCHAR(50) NOT NULL,
        CONSTRAINT PK_TipoMovimiento PRIMARY KEY CLUSTERED (id_tipo_movimiento)
    );
END
GO

-- ---------------------------------------------------------------------
-- 6. TABLA: MetodoPago
-- ---------------------------------------------------------------------
IF OBJECT_ID('dbo.MetodoPago', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.MetodoPago (
        id_metodo_pago INT IDENTITY(1,1) NOT NULL,
        descripcion VARCHAR(50) NOT NULL,
        CONSTRAINT PK_MetodoPago PRIMARY KEY CLUSTERED (id_metodo_pago)
    );
END
GO

-- ---------------------------------------------------------------------
-- 7. TABLA: CajaSesion
-- ---------------------------------------------------------------------
IF OBJECT_ID('dbo.CajaSesion', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.CajaSesion (
        id_caja_sesion INT IDENTITY(100,1) NOT NULL,
        id_usuario_apertura INT NOT NULL,
        id_usuario_cierre INT NULL,
        fecha_apertura DATETIME NOT NULL CONSTRAINT DF_Caja_Apertura DEFAULT GETDATE(),
        monto_inicial DECIMAL(10,2) NOT NULL CONSTRAINT DF_Caja_Inicial DEFAULT 0.00,
        fecha_cierre DATETIME NULL,
        monto_esperado DECIMAL(10,2) NULL,
        monto_real DECIMAL(10,2) NULL,
        diferencia DECIMAL(10,2) NULL,
        estado VARCHAR(20) NOT NULL CONSTRAINT DF_Caja_Estado DEFAULT 'Abierta',
        observaciones VARCHAR(255) NULL,
        CONSTRAINT PK_CajaSesion PRIMARY KEY CLUSTERED (id_caja_sesion),
        CONSTRAINT FK_CajaSesion_UsuarioApertura FOREIGN KEY (id_usuario_apertura) REFERENCES dbo.Usuario(id_usuario),
        CONSTRAINT FK_CajaSesion_UsuarioCierre FOREIGN KEY (id_usuario_cierre) REFERENCES dbo.Usuario(id_usuario)
    );
END
GO

-- ---------------------------------------------------------------------
-- 8. TABLA: Movimiento
-- ---------------------------------------------------------------------
IF OBJECT_ID('dbo.Movimiento', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Movimiento (
        id_movimiento INT IDENTITY(1,1) NOT NULL,
        id_caja_sesion INT NOT NULL,
        fecha DATETIME NOT NULL CONSTRAINT DF_Movimiento_Fecha DEFAULT GETDATE(),
        id_tipo_movimiento INT NOT NULL,
        categoria VARCHAR(50) NOT NULL,
        actividad_descripcion VARCHAR(255) NOT NULL,
        id_usuario INT NOT NULL,
        id_cliente INT NULL,
        id_metodo_pago INT NOT NULL,
        total_ganancia_real DECIMAL(10,2) NOT NULL CONSTRAINT DF_Movimiento_Ganancia DEFAULT 0.00,
        evidencia_url VARCHAR(500) NULL,
        CONSTRAINT PK_Movimiento PRIMARY KEY CLUSTERED (id_movimiento),
        CONSTRAINT FK_Movimiento_CajaSesion FOREIGN KEY (id_caja_sesion) REFERENCES dbo.CajaSesion(id_caja_sesion),
        CONSTRAINT FK_Movimiento_TipoMovimiento FOREIGN KEY (id_tipo_movimiento) REFERENCES dbo.TipoMovimiento(id_tipo_movimiento),
        CONSTRAINT FK_Movimiento_Usuario FOREIGN KEY (id_usuario) REFERENCES dbo.Usuario(id_usuario),
        CONSTRAINT FK_Movimiento_Cliente FOREIGN KEY (id_cliente) REFERENCES dbo.Cliente(id_cliente),
        CONSTRAINT FK_Movimiento_MetodoPago FOREIGN KEY (id_metodo_pago) REFERENCES dbo.MetodoPago(id_metodo_pago)
    );
END
GO

-- ---------------------------------------------------------------------
-- 9. TABLA: Servicios
-- ---------------------------------------------------------------------
IF OBJECT_ID('dbo.Servicios', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Servicios (
        id_servicio INT IDENTITY(1,1) NOT NULL,
        nombre_servicio VARCHAR(150) NOT NULL,
        precio_sugerido DECIMAL(10,2) NOT NULL,
        CONSTRAINT PK_Servicios PRIMARY KEY CLUSTERED (id_servicio)
    );
END
GO

-- ---------------------------------------------------------------------
-- 10. TABLA: Detalle_Movimiento_Servicio
-- ---------------------------------------------------------------------
IF OBJECT_ID('dbo.Detalle_Movimiento_Servicio', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Detalle_Movimiento_Servicio (
        id_detalle_servicio INT IDENTITY(1,1) NOT NULL,
        id_movimiento INT NOT NULL,
        id_servicio INT NOT NULL,
        precio_cobrado DECIMAL(10,2) NOT NULL,
        CONSTRAINT PK_DetalleServicio PRIMARY KEY CLUSTERED (id_detalle_servicio),
        CONSTRAINT FK_DetalleServicio_Movimiento FOREIGN KEY (id_movimiento) REFERENCES dbo.Movimiento(id_movimiento) ON DELETE CASCADE,
        CONSTRAINT FK_DetalleServicio_Servicio FOREIGN KEY (id_servicio) REFERENCES dbo.Servicios(id_servicio)
    );
END
GO

-- ---------------------------------------------------------------------
-- 11. TABLA: Consumibles (Repuestos & Insumos)
-- ---------------------------------------------------------------------
IF OBJECT_ID('dbo.Consumibles', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Consumibles (
        id_consumible INT IDENTITY(1,1) NOT NULL,
        nombre VARCHAR(150) NOT NULL,
        precio_compra DECIMAL(10,2) NOT NULL,
        precio_venta DECIMAL(10,2) NOT NULL,
        stock INT NOT NULL CONSTRAINT DF_Consumibles_Stock DEFAULT 0,
        CONSTRAINT PK_Consumibles PRIMARY KEY CLUSTERED (id_consumible)
    );
END
GO

-- ---------------------------------------------------------------------
-- 12. TABLA: Detalle_Movimiento_Consumible
-- ---------------------------------------------------------------------
IF OBJECT_ID('dbo.Detalle_Movimiento_Consumible', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Detalle_Movimiento_Consumible (
        id_detalle_consumible INT IDENTITY(1,1) NOT NULL,
        id_movimiento INT NOT NULL,
        id_consumible INT NOT NULL,
        cantidad INT NOT NULL CONSTRAINT DF_DetalleConsumible_Cant DEFAULT 1,
        subtotal_compra DECIMAL(10,2) NOT NULL,
        subtotal_venta DECIMAL(10,2) NOT NULL,
        CONSTRAINT PK_DetalleConsumible PRIMARY KEY CLUSTERED (id_detalle_consumible),
        CONSTRAINT FK_DetalleConsumible_Movimiento FOREIGN KEY (id_movimiento) REFERENCES dbo.Movimiento(id_movimiento) ON DELETE CASCADE,
        CONSTRAINT FK_DetalleConsumible_Consumible FOREIGN KEY (id_consumible) REFERENCES dbo.Consumibles(id_consumible)
    );
END
GO

-- =====================================================================
-- TRIGGER PARA CONTROL AUTOMATICO DE STOCK AL DESPACHAR CONSUMIBLES
-- =====================================================================
IF OBJECT_ID('dbo.trg_DescontarStockConsumibles', 'TR') IS NOT NULL
    DROP TRIGGER dbo.trg_DescontarStockConsumibles;
GO

CREATE TRIGGER dbo.trg_DescontarStockConsumibles
ON dbo.Detalle_Movimiento_Consumible
AFTER INSERT
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE c
    SET c.stock = c.stock - i.cantidad
    FROM dbo.Consumibles c
    INNER JOIN inserted i ON c.id_consumible = i.id_consumible;
END
GO

-- =====================================================================
-- VISTA ANALITICA: RESUMEN DE GANANCIA REAL POR MOVIMIENTO
-- =====================================================================
IF OBJECT_ID('dbo.vw_ReporteGananciaReal', 'V') IS NOT NULL
    DROP VIEW dbo.vw_ReporteGananciaReal;
GO

CREATE VIEW dbo.vw_ReporteGananciaReal
AS
SELECT 
    m.id_movimiento,
    m.fecha,
    c.placa,
    CONCAT(c.nombre, ' ', c.apellidos) AS cliente_nombre,
    u.nombre_usuario AS cajero_o_mecanico,
    mp.descripcion AS metodo_pago,
    tm.descripcion AS tipo_movimiento,
    ISNULL(SUM(dms.precio_cobrado), 0) AS total_mano_obra,
    ISNULL(SUM(dmc.subtotal_venta), 0) AS total_repuestos_venta,
    ISNULL(SUM(dmc.subtotal_compra), 0) AS costo_base_insumos,
    (ISNULL(SUM(dms.precio_cobrado), 0) + ISNULL(SUM(dmc.subtotal_venta), 0)) AS total_cobrado_cliente,
    m.total_ganancia_real,
    m.evidencia_url
FROM dbo.Movimiento m
LEFT JOIN dbo.Cliente c ON m.id_cliente = c.id_cliente
INNER JOIN dbo.Usuario u ON m.id_usuario = u.id_usuario
INNER JOIN dbo.MetodoPago mp ON m.id_metodo_pago = mp.id_metodo_pago
INNER JOIN dbo.TipoMovimiento tm ON m.id_tipo_movimiento = tm.id_tipo_movimiento
LEFT JOIN dbo.Detalle_Movimiento_Servicio dms ON m.id_movimiento = dms.id_movimiento
LEFT JOIN dbo.Detalle_Movimiento_Consumible dmc ON m.id_movimiento = dmc.id_movimiento
GROUP BY 
    m.id_movimiento, m.fecha, c.placa, c.nombre, c.apellidos, 
    u.nombre_usuario, mp.descripcion, tm.descripcion, m.total_ganancia_real, m.evidencia_url;
GO

-- =====================================================================
-- DATOS INICIALES (SEED DATA PARA EMPEZAR A OPERAR)
-- =====================================================================
SET IDENTITY_INSERT dbo.Rol ON;
INSERT INTO dbo.Rol (id_rol, descripcion) VALUES
(1, 'Administrador General'),
(2, 'Jefe de Taller / Mecánico Senior'),
(3, 'Mecánico Especialista'),
(4, 'Cajero / Atención al Cliente');
SET IDENTITY_INSERT dbo.Rol OFF;

SET IDENTITY_INSERT dbo.Empleado ON;
INSERT INTO dbo.Empleado (id_empleado, id_rol, nombre, apellidos, estado_seguro) VALUES
(1, 1, 'Carlos', 'Ramos Morales', 'Activo (SCTR + EPS)'),
(2, 2, 'Miguel', 'Huamán Quispe', 'Activo (SCTR Vigente)'),
(3, 3, 'Jorge', 'Gómez Valdivia', 'Activo (EsSalud)'),
(4, 4, 'Valeria', 'Pinto Sánchez', 'Activo (SCTR Vigente)');
SET IDENTITY_INSERT dbo.Empleado OFF;

SET IDENTITY_INSERT dbo.Usuario ON;
INSERT INTO dbo.Usuario (id_usuario, id_empleado, nombre_usuario, contrasena) VALUES
(1, 1, 'cramos', 'admin123'),
(2, 2, 'mhuaman', 'mecanico123'),
(3, 3, 'jgomez', 'taller123'),
(4, 4, 'vpinto', 'caja123');
SET IDENTITY_INSERT dbo.Usuario OFF;

SET IDENTITY_INSERT dbo.TipoMovimiento ON;
INSERT INTO dbo.TipoMovimiento (id_tipo_movimiento, descripcion) VALUES
(1, 'Ingreso por Servicio y Reparación'),
(2, 'Venta Directa de Repuestos en Mostrador'),
(3, 'Egreso / Gasto Operativo de Taller'),
(4, 'Ajuste / Retiro de Caja Menor');
SET IDENTITY_INSERT dbo.TipoMovimiento OFF;

SET IDENTITY_INSERT dbo.MetodoPago ON;
INSERT INTO dbo.MetodoPago (id_metodo_pago, descripcion) VALUES
(1, 'Efectivo'),
(2, 'Yape'),
(3, 'Plin'),
(4, 'Transferencia Bancaria (BCP/BBVA)'),
(5, 'Tarjeta Débito/Crédito POS');
SET IDENTITY_INSERT dbo.MetodoPago OFF;

SET IDENTITY_INSERT dbo.Servicios ON;
INSERT INTO dbo.Servicios (id_servicio, nombre_servicio, precio_sugerido) VALUES
(1, 'Mantenimiento Preventivo Integral', 45.00),
(2, 'Cambio de Aceite & Ajuste General', 25.00),
(3, 'Calibración de Frenos y Zapatas', 35.00),
(4, 'Bajada y Limpieza de Motor Menor', 90.00),
(5, 'Sincronización y Limpieza de Inyector/Carburador', 40.00),
(6, 'Diagnóstico Eléctrico y Carga de Batería', 30.00),
(7, 'Enllante & Parchado Vulcanizado', 20.00);
SET IDENTITY_INSERT dbo.Servicios OFF;

SET IDENTITY_INSERT dbo.Consumibles ON;
INSERT INTO dbo.Consumibles (id_consumible, nombre, precio_compra, precio_venta, stock) VALUES
(1, 'Aceite Motul 5100 15W50 4T Semi-Sintético (1L)', 25.00, 45.00, 15),
(2, 'Bujía NGK C7HSA Especial Motos', 8.00, 18.00, 20),
(3, 'Pastillas de Freno Cerámicas Delanteras', 15.00, 35.00, 8),
(4, 'Kit Arrastre Reforzado 428H (Cadena+Catalina+Piñón)', 70.00, 130.00, 5),
(5, 'Filtro de Aceite Genérico Alto Flujo', 7.00, 15.00, 14),
(6, 'Cámara de Aire Llanta Aro 18 Reforzada', 14.00, 28.00, 6),
(7, 'Líquido de Frenos DOT 4 Bosch (250ml)', 10.00, 22.00, 10),
(8, 'Foco LED Halógeno H4 Luz Blanca 12V', 18.00, 38.00, 9);
SET IDENTITY_INSERT dbo.Consumibles OFF;

PRINT '>> [OK] Base de datos PRACTICASO2 y sus 12 tablas creadas exitosamente.';
GO
`;

function descargarScriptSQL() {
  const blob = new Blob([SQL_SERVER_SCRIPT], { type: 'text/sql;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', 'PRACTICASO2_SQLServer_Script.sql');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function copiarScriptSQL() {
  navigator.clipboard.writeText(SQL_SERVER_SCRIPT).then(() => {
    mostrarToast('Script SQL Server copiado al portapapeles exitosamente', 'success');
  }).catch(() => {
    mostrarToast('No se pudo copiar automáticamente. Puedes seleccionarlo manualmente.', 'info');
  });
}
