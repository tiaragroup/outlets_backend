import { TranslationsService } from '../menu/services/translations.service';
import { WhyChooseUsService } from '../why-choose-us/why-choose-us.service';
import { StorySectionsService } from './story-sections.service';

// The injected repositories can only read, so a write outside the transaction fails.
describe.each([
  ['stats', StorySectionsService],
  ['features', WhyChooseUsService],
])('saving a section with %s', (list, Service) => {
  const section = { id: 5, moduleId: 1, slug: 'a', [list]: [] };
  const readOnly = {
    create: (value: object) => value,
    findOne: () => Promise.resolve(section),
  };
  const repo = {
    create: (value: object) => value,
    save: jest.fn((value: object) => Promise.resolve({ ...value, id: 5 })),
    update: jest.fn(),
    upsert: jest.fn(),
    delete: jest.fn(),
    find: () => Promise.resolve([{ id: 9 }]),
  };
  const transaction = jest.fn((work: (manager: object) => Promise<unknown>) =>
    work({ getRepository: () => repo }),
  );
  const translations = new TranslationsService({
    find: () => Promise.resolve([]),
  } as never);
  const service = new Service(
    { transaction } as never,
    readOnly as never,
    readOnly as never,
    translations,
  );
  const dto = {
    moduleId: 1,
    slug: 'a',
    translations: { en: { title: 't' } },
    [list]: [{ slug: 'x', translations: { en: { title: 't' } } }],
  };

  beforeEach(() => jest.clearAllMocks());

  it('creates everything in one transaction', async () => {
    await service.create(dto);
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(repo.save).toHaveBeenCalledTimes(2);
    expect(repo.upsert).toHaveBeenCalledTimes(2);
  });

  it('updates everything in one transaction', async () => {
    await service.update(5, dto);
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(repo.update).toHaveBeenCalledTimes(1);
    expect(repo.delete).toHaveBeenCalledTimes(2);
    expect(repo.save).toHaveBeenCalledTimes(1);
  });
});
