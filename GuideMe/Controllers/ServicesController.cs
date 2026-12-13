using GuideMe.Models;
using GuideMe.Services;
using Microsoft.AspNetCore.Mvc;

namespace GuideMe.Controllers;

[ApiController]
[Route("api/services")]
public class ServicesController(ServicesRepository repository, IWebHostEnvironment env) : ControllerBase
{
    private static readonly HashSet<string> AllowedImageExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".jpg", ".jpeg", ".png", ".webp"
    };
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

    [HttpPost("upload")]
    [RequestSizeLimit(40_000_000)]
    public async Task<ActionResult<object>> UploadImages([FromForm] List<IFormFile> files)
    {
        if (files is null || files.Count == 0)
        {
            return BadRequest(new { message = "Оберіть хоча б одне зображення для завантаження." });
        }

        if (files.Count > 15)
        {
            return BadRequest(new { message = "За один раз можна завантажити не більше 15 зображень." });
        }

        var webRoot = string.IsNullOrWhiteSpace(env.WebRootPath)
            ? Path.Combine(env.ContentRootPath, "wwwroot")
            : env.WebRootPath;
        var uploadsDir = Path.Combine(webRoot, "uploads");
        Directory.CreateDirectory(uploadsDir);

        var urls = new List<string>();
        foreach (var file in files)
        {
            if (file.Length <= 0 || file.Length > 10_000_000)
            {
                return BadRequest(new { message = "Розмір кожного зображення має бути до 10 МБ." });
            }

            var ext = Path.GetExtension(file.FileName);
            if (string.IsNullOrWhiteSpace(ext) || !AllowedImageExtensions.Contains(ext))
            {
                return BadRequest(new { message = "Дозволені лише зображення у форматах JPG, PNG або WEBP." });
            }

            var safeName = $"{Guid.NewGuid():N}{ext.ToLowerInvariant()}";
            var fullPath = Path.Combine(uploadsDir, safeName);
            await using var stream = new FileStream(fullPath, FileMode.Create);
            await file.CopyToAsync(stream);

            urls.Add($"/uploads/{safeName}");
        }

        return Ok(new { urls });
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
