using GuideMe.Models;
using GuideMe.Services;
using Microsoft.AspNetCore.Mvc;

namespace GuideMe.Controllers;

[ApiController]
[Route("api/services")]
public class ServicesController(ServicesRepository repository) : ControllerBase
{
    [HttpGet]
    public ActionResult<List<ServiceItem>> GetAll([FromQuery] ServiceFilterQuery query)
    {
        return Ok(repository.GetAll(query));
    }

    [HttpGet("{id}")]
    public ActionResult<ServiceItem> GetById(string id)
    {
        var service = repository.GetByIdAndIncrementViews(id);
        if (service is null)
        {
            return NotFound(new { message = "Послугу не знайдено." });
        }

        return Ok(service);
    }

    [HttpPost]
    public ActionResult<ServiceItem> Create([FromBody] CreateServiceRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.BusinessName) ||
            string.IsNullOrWhiteSpace(request.Title) ||
            string.IsNullOrWhiteSpace(request.Category) ||
            string.IsNullOrWhiteSpace(request.District))
        {
            return BadRequest(new { message = "Поля businessName, title, category та district є обов'язковими." });
        }

        if (request.PriceFrom < 0)
        {
            return BadRequest(new { message = "Поле priceFrom не може бути від'ємним." });
        }

        if (request.PriceTo.HasValue && request.PriceTo.Value < request.PriceFrom)
        {
            return BadRequest(new { message = "Поле priceTo не може бути меншим за priceFrom." });
        }

        var (created, error) = repository.Create(request);
        if (error is not null || created is null)
        {
            return BadRequest(new { message = error ?? "Не вдалося створити послугу." });
        }

        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpDelete("{id}")]
    public IActionResult Delete(string id)
    {
        if (!repository.Delete(id))
        {
            return NotFound(new { message = "Послугу не знайдено." });
        }

        return NoContent();
    }

    [HttpPost("{id}/reviews")]
    public ActionResult<ServiceItem> AddReview(string id, [FromBody] CreateReviewRequest request)
    {
        if (request.Rating is < 1 or > 5)
        {
            return BadRequest(new { message = "Оцінка rating має бути в межах від 1 до 5." });
        }

        if (string.IsNullOrWhiteSpace(request.AuthorName) || string.IsNullOrWhiteSpace(request.Comment))
        {
            return BadRequest(new { message = "Поля authorName та comment є обов'язковими." });
        }

        var updated = repository.AddReview(id, request);
        if (updated is null)
        {
            return NotFound(new { message = "Послугу не знайдено." });
        }

        return StatusCode(StatusCodes.Status201Created, updated);
    }
}
