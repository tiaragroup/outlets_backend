import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  findById(id: number) {
    return this.userRepository.findOne({
      where: { id },
    });
  }

  findByEmailWithPassword(email: string) {
    return this.userRepository.findOne({
      where: { email: email.toLowerCase() },
      select: {
        id: true,
        name: true,
        email: true,
        password: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  updatePassword(id: number, password: string) {
    return this.userRepository.update(id, {
      password,
      resetPasswordToken: null,
      resetPasswordExpiresAt: null,
    });
  }

  findByEmail(email: string) {
    return this.userRepository.findOne({
      where: { email: email.toLowerCase() },
    });
  }

  setResetToken(id: number, tokenHash: string, expiresAt: Date) {
    return this.userRepository.update(id, {
      resetPasswordToken: tokenHash,
      resetPasswordExpiresAt: expiresAt,
    });
  }

  findByValidResetToken(tokenHash: string) {
    return this.userRepository.findOne({
      where: {
        resetPasswordToken: tokenHash,
        resetPasswordExpiresAt: MoreThan(new Date()),
      },
    });
  }
}
