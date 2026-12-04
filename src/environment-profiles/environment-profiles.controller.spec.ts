import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { EnvironmentProfilesController } from './environment-profiles.controller';
import { EnvironmentProfilesService } from './environment-profiles.service';
import { Metric } from './environment-profile.defaults';

describe('EnvironmentProfilesController', () => {
  let controller: EnvironmentProfilesController;
  const service = {
    findAll: jest.fn(),
    getDefaults: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };
  const userId = 7;
  const req = { user: { userId, username: 'user' } } as Parameters<
    EnvironmentProfilesController['findAll']
  >[0];
  const ranges = [
    {
      metric: Metric.VPD,
      lowMin: 0.4,
      idealMin: 0.8,
      idealMax: 1.2,
      highMax: 1.6,
    },
  ];

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EnvironmentProfilesController],
      providers: [
        { provide: EnvironmentProfilesService, useValue: service },
        { provide: JwtService, useValue: {} },
      ],
    }).compile();
    controller = module.get(EnvironmentProfilesController);
  });

  it('is protected by JwtGuard', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      EnvironmentProfilesController,
    ) as unknown[];
    expect(guards).toEqual([JwtGuard]);
  });

  it('passes the JWT userId to every user-scoped call', async () => {
    await controller.findAll(req);
    await controller.findOne(req, 3);
    await controller.create(req, { name: 'P', ranges });
    await controller.update(req, 3, { name: 'Q' });
    await controller.remove(req, 3);

    expect(service.findAll).toHaveBeenCalledWith(userId);
    expect(service.findOne).toHaveBeenCalledWith(3, userId);
    expect(service.create).toHaveBeenCalledWith(userId, { name: 'P', ranges });
    expect(service.update).toHaveBeenCalledWith(3, userId, { name: 'Q' });
    expect(service.remove).toHaveBeenCalledWith(3, userId);
  });

  it('returns the defaults', () => {
    service.getDefaults.mockReturnValue(ranges);
    expect(controller.getDefaults()).toEqual(ranges);
  });
});
