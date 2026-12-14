import { Module } from '@nestjs/common';
import { ThirdPartyApisController } from './third-party-apis.controller';
import { ThirdPartyApisService } from './third-party-apis.service';

@Module({ controllers: [ThirdPartyApisController], providers: [ThirdPartyApisService] })
export class ThirdPartyApisModule {}
