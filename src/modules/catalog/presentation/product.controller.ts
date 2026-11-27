import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { CatalogService } from '../application/catalog.service';
import { UseGuards } from '@nestjs/common';
import { CatalogAdminGuard } from './catalog-admin.guard';
import { CreateProductDto, UpdateProductDto } from './dto/product.dto';

@Controller('products')
@UseGuards(CatalogAdminGuard)
export class ProductController {
  constructor(private readonly catalogService: CatalogService) {}

  @Post()
  create(@Body() body: CreateProductDto) {
    return this.catalogService.createProduct(body);
  }

  @Get()
  list() {
    return this.catalogService.listProducts();
  }

  @Get(':id')
  getById(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.catalogService.getProduct(id);
  }

  @Patch(':id')
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateProductDto,
  ) {
    return this.catalogService.updateProduct(id, body);
  }

  @Post(':productId/protocols/:protocolId')
  @HttpCode(HttpStatus.OK)
  linkProtocol(
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @Param('protocolId', new ParseUUIDPipe()) protocolId: string,
  ) {
    return this.catalogService.linkProtocolToProduct(productId, protocolId);
  }

  @Delete(':productId/protocols/:protocolId')
  @HttpCode(HttpStatus.OK)
  unlinkProtocol(
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @Param('protocolId', new ParseUUIDPipe()) protocolId: string,
  ) {
    return this.catalogService.unlinkProtocolFromProduct(productId, protocolId);
  }
}
