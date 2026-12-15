import { Module } from '@nestjs/common';
import { FirebaseStorageService } from '@modules/shared';
import { StorageController } from './presentation/controllers/storage.controller';

@Module({
  controllers: [StorageController],
  providers: [FirebaseStorageService],
  exports: [FirebaseStorageService],
})
export class StorageModule {}
