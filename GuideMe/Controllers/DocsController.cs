using Microsoft.AspNetCore.Mvc;

namespace GuideMe.Controllers
{
    public class DocsController : Controller
    {
        public IActionResult Index()
        {
            return View();
        }
    }
}
