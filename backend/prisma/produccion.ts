// prisma/produccion.ts — Arranque inicial de la base de PRODUCCIÓN.
// Crea o actualiza el catálogo (departamentos, empresas, módulos) y, solo si todavía
// no existe ningún usuario ADMIN, crea uno con una contraseña aleatoria que se
// muestra UNA sola vez en la consola. No crea usuarios ni datos de prueba.
//
// Uso (en VM-App, dentro de la carpeta del backend):
//   npm run prisma:produccion
// Variables opcionales: ADMIN_USUARIO (por defecto "admin"), ADMIN_NOMBRE.

import { PrismaClient, RoleName } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { randomInt } from 'node:crypto';
import { EMPRESAS, MODULOS, sembrarCatalogo } from './catalogo';

const prisma = new PrismaClient();

/** 20 caracteres sin ambiguos (0/O, 1/l/I); siempre incluye letras y números. */
function generarContrasena(): string {
  const letras = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
  const numeros = '23456789';
  const todos = letras + numeros;
  const elegir = (c: string) => c.charAt(randomInt(c.length));
  const chars = [elegir(letras), elegir(numeros)];
  while (chars.length < 20) chars.push(elegir(todos));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join('');
}

async function main(): Promise<void> {
  const ids = await sembrarCatalogo(prisma);
  console.log(`Catálogo listo: empresas ${EMPRESAS.map((e) => e.code).join(', ')} · ${MODULOS.length} módulos.`);

  const adminExistente = await prisma.user.findFirst({ where: { role: RoleName.ADMIN }, select: { username: true } });
  if (adminExistente) {
    console.log(`Ya existe un administrador (${adminExistente.username}); no se crea otro.`);
    return;
  }

  const usuario = (process.env.ADMIN_USUARIO ?? 'admin').trim().toLowerCase();
  const contrasena = generarContrasena();
  await prisma.user.create({
    data: {
      username: usuario,
      fullName: process.env.ADMIN_NOMBRE ?? 'Administrador del sistema',
      jobTitle: 'Administrador del sistema',
      passwordHash: await bcrypt.hash(contrasena, 12),
      role: RoleName.ADMIN,
      departmentId: ids.departamento('TI'),
      companies: { create: EMPRESAS.map((e) => ({ companyId: ids.empresa(e.code) })) },
    },
  });

  console.log('==================================================================');
  console.log(' Administrador creado (anote la contraseña: no se vuelve a mostrar)');
  console.log(`   Usuario:    ${usuario}`);
  console.log(`   Contraseña: ${contrasena}`);
  console.log(' Entra solo al Administrador de Permisos; asígnele módulos si los necesita.');
  console.log('==================================================================');
}

main()
  .catch((e: unknown) => {
    console.error('Error en el arranque de producción:', e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
