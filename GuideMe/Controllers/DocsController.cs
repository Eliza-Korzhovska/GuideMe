using GuideMe.Models;
using GuideMe.Services;
using Microsoft.AspNetCore.Mvc;

namespace GuideMe.Controllers;

[ApiController]
[Route("api/docs")]
public class DocsController(DocsService docsService) : ControllerBase
{
    [HttpGet("categories")]
    public ActionResult<List<DocCategoryDto>> GetCategories()
    {
        return Ok(docsService.GetCategories());
    }

    [HttpPost("route")]
    public ActionResult<DocRoute> GetRoute([FromBody] DocRouteRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.ScenarioId))
        {
            return BadRequest(new { message = "Поле scenarioId є обов'язковим." });
        }

        var route = docsService.ResolveRoute(request);
        if (route is null)
        {
            return NotFound(new { message = "Сценарій не знайдено." });
        }

        return Ok(route);
    }
}
