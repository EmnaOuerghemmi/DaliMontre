import { Body, Controller, Delete, Get, HttpCode, Injectable, Module, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import { conflict, notFound } from '../../common/errors';
import { UuidPipe } from '../../common/pipes/uuid.pipe';
import type { AuthUser } from '../../common/types/auth-user';
import { deliveryAddressShape, v } from '../../common/validation';
import { PrismaService } from '../../prisma/prisma.service';

class AddressDto extends createZodDto(z.object({ ...deliveryAddressShape, line: v.text(200, 5), isDefault: z.boolean().default(false) })) {}

const MAX_ADDRESSES = 10;

@Injectable()
export class AddressesService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.address.findMany({ where: { userId }, orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] });
  }

  async create(userId: string, dto: AddressDto) {
    return this.prisma.$transaction(async (tx) => {
      const count = await tx.address.count({ where: { userId } });
      if (count >= MAX_ADDRESSES) throw conflict('TOO_MANY_ADDRESSES', `${MAX_ADDRESSES} adresses au maximum. Supprimez-en une.`);
      const isDefault = dto.isDefault || count === 0;
      if (isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
      return tx.address.create({ data: { ...dto, isDefault, userId } });
    });
  }

  async update(userId: string, id: string, dto: AddressDto) {
    await this.assertOwner(userId, id);
    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
      return tx.address.update({ where: { id }, data: dto });
    });
  }

  async remove(userId: string, id: string) {
    await this.assertOwner(userId, id);
    await this.prisma.address.delete({ where: { id } });
  }

  private async assertOwner(userId: string, id: string) {
    if (!(await this.prisma.address.findFirst({ where: { id, userId } }))) throw notFound('Adresse');
  }
}

@ApiTags('Compte')
@Controller('me/addresses')
class AddressesController {
  constructor(private readonly addresses: AddressesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.addresses.list(user.id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: AddressDto) {
    return this.addresses.create(user.id, dto);
  }

  @Put(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', UuidPipe) id: string, @Body() dto: AddressDto) {
    return this.addresses.update(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser, @Param('id', UuidPipe) id: string) {
    await this.addresses.remove(user.id, id);
  }
}

@Module({ controllers: [AddressesController], providers: [AddressesService] })
export class AddressesModule {}
