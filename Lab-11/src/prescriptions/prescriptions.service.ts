import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventsGateway } from '../notifications/events.gateway.js';
import { MailService } from '../notifications/mail.service.js';
import { buildPrescriptionEmail } from '../notifications/templates/prescription-approved.template.js';
import { MedicineEntity } from '../medicines/entities/medicine.entity.js';
import {
  CreatePrescriptionDto,
  UpdatePrescriptionStatusDto,
} from './dto/prescription.dto.js';
import {
  PRESCRIPTION_STATUSES,
  PrescriptionEntity,
} from './entities/prescription.entity.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Injectable()
export class PrescriptionsService {
  private readonly logger = new Logger(PrescriptionsService.name);

  constructor(
    @InjectRepository(PrescriptionEntity)
    private readonly repo: Repository<PrescriptionEntity>,
    @InjectRepository(MedicineEntity)
    private readonly medicinesRepo: Repository<MedicineEntity>,
    private readonly eventsGateway: EventsGateway,
    private readonly mailService: MailService,
  ) {}

  async create(dto: CreatePrescriptionDto): Promise<PrescriptionEntity> {
    if (!EMAIL_RE.test(dto.customerEmail ?? '')) {
      throw new BadRequestException('Некоректний email покупця');
    }
    let medicine: MedicineEntity | null = null;
    if (dto.medicineId !== undefined) {
      medicine = await this.medicinesRepo.findOne({
        where: { id: dto.medicineId },
      });
      if (medicine === null) {
        throw new BadRequestException(
          `Лікарський засіб з ID ${dto.medicineId} не знайдено`,
        );
      }
    }
    return this.repo.save(
      this.repo.create({
        customerEmail: dto.customerEmail,
        medicine,
        status: 'PENDING',
      }),
    );
  }

  findOne(id: string): Promise<PrescriptionEntity> {
    return this.findOrFail(id);
  }

  /**
   * Зміна статусу рецепта. Синхронно: оновлює БД, шле WebSocket-подію в кімнату
   * prescription_<rxId>, а при верифікації (APPROVED) — HTML-лист покупцю.
   */
  async updateStatus(id: string, dto: UpdatePrescriptionStatusDto) {
    if (!PRESCRIPTION_STATUSES.includes(dto.status)) {
      throw new BadRequestException(
        `Статус має бути одним із: ${PRESCRIPTION_STATUSES.join(', ')}`,
      );
    }
    const prescription = await this.findOrFail(id);
    prescription.status = dto.status;
    if (dto.customerEmail !== undefined) {
      if (!EMAIL_RE.test(dto.customerEmail))
        throw new BadRequestException('Некоректний email покупця');
      prescription.customerEmail = dto.customerEmail;
    }
    const saved = await this.repo.save(prescription);

    const room = `prescription_${saved.id}`;
    const payload = {
      rxId: saved.id,
      status: saved.status,
      timestamp: saved.updatedAt.toISOString(),
    };

    if (saved.status === 'APPROVED') {
      this.eventsGateway.emitToRoom(room, 'prescriptionApproved', payload);
      const html = buildPrescriptionEmail({
        rxId: saved.id,
        medicineTitle: saved.medicine?.title ?? 'Препарат за рецептом',
        status: saved.status,
        dateText: saved.updatedAt.toLocaleString('uk-UA'),
      });
      let emailSent = true;
      try {
        await this.mailService.sendNotificationEmail(
          saved.customerEmail,
          'Ваш рецепт верифіковано: препарат готовий',
          html,
        );
      } catch (error) {
        emailSent = false;
        this.logger.error(
          `Не вдалося надіслати лист: ${(error as Error).message}`,
        );
      }
      return { success: true, prescription: saved, emailSent };
    }

    this.eventsGateway.emitToRoom(room, 'prescriptionStatusChanged', payload);
    return { success: true, prescription: saved, emailSent: false };
  }

  private async findOrFail(id: string): Promise<PrescriptionEntity> {
    const found = await this.repo.findOne({
      where: { id },
      relations: { medicine: true },
    });
    if (found === null) {
      throw new NotFoundException(`Рецепт з ID ${id} не знайдено`);
    }
    return found;
  }
}
