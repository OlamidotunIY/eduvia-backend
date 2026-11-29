import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SearchQuestionsDto } from '../presentation/dto/search-questions.dto';

describe('SearchQuestionsDto', () => {
  it('transforms string query parameters into typed numbers and booleans', async () => {
    const dto = plainToInstance(SearchQuestionsDto, {
      skip: '10',
      take: '25',
      difficultyLevel: '3',
      isPublished: 'true',
      search: 'algebra',
    });

    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
    expect(dto.skip).toBe(10);
    expect(dto.take).toBe(25);
    expect(dto.difficultyLevel).toBe(3);
    expect(dto.isPublished).toBe(true);
  });
});
